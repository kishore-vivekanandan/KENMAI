-- Account deletion: soft-delete with 30-day grace period.
--
-- Flow:
--   1. User requests deletion → account_status = 'deletion_pending',
--      deletion_requested_at = now(), scheduled_deletion_at = now() + 30 days
--   2. Account immediately invisible to other users (all RPCs filter it out)
--   3. User can cancel within 30 days → status cleared
--   4. pg_cron runs daily, hard-deletes app data for overdue accounts
--   5. Vercel cron calls /api/cron/process-deletions to clean up auth.users

-- ── 1. Add deletion columns to profiles ─────────────────────────────────────

alter table public.profiles
  add column account_status        text        not null default 'active'
                                   check (account_status in ('active', 'deletion_pending')),
  add column deletion_requested_at timestamptz,
  add column scheduled_deletion_at timestamptz;

create index profiles_deletion_idx
  on public.profiles (account_status, scheduled_deletion_at)
  where account_status = 'deletion_pending';

-- ── 2. feed() — exclude deletion_pending authors ────────────────────────────

drop function if exists public.feed(text);

create function public.feed(p_user_id text)
returns table (
  id             uuid,
  author_id      text,
  author_name    text,
  author_avatar  text,
  body           text,
  created_at     timestamptz,
  comment_count  integer,
  reaction_count integer,
  my_reaction    text,
  vattam_tags    jsonb
)
language sql
security definer
set search_path = ''
as $$
  with graph as (
    select p_user_id as uid
    union select followee_id from public.follows where follower_id = p_user_id
    union select case when requester_id = p_user_id then addressee_id else requester_id end
    from public.connection_requests
    where status = 'accepted' and p_user_id in (requester_id, addressee_id)
  )
  select
    p.id, p.author_id, pr.display_name, pr.avatar_url, p.body, p.created_at,
    (select count(*)::integer from public.comments c where c.post_id = p.id),
    (select count(*)::integer from public.reactions r where r.post_id = p.id),
    (select r.kind from public.reactions r where r.post_id = p.id and r.profile_id = p_user_id limit 1),
    coalesce(
      (select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'emoji', v.emoji, 'slug', v.slug))
       from public.post_vattams pv
       join public.vattams v on v.id = pv.vattam_id
       where pv.post_id = p.id),
      '[]'::jsonb
    )
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  where p.author_id in (select uid from graph)
    and pr.account_status = 'active'
  order by p.created_at desc
  limit 100;
$$;

grant execute on function public.feed(text) to authenticated;

-- ── 3. people_with_shared_affiliations() — exclude deletion_pending ──────────

drop function if exists public.people_with_shared_affiliations(text);

create function public.people_with_shared_affiliations(p_user_id text)
returns table (
  profile_id       text,
  display_name     text,
  headline         text,
  avatar_url       text,
  shared_count     integer,
  shared_org_names text[]
)
language sql
security invoker
set search_path = ''
as $$
  select
    p.id,
    p.display_name,
    p.headline,
    p.avatar_url,
    count(distinct mine.organization_id)::integer as shared_count,
    array_agg(distinct o.name order by o.name)     as shared_org_names
  from public.affiliations mine
  join public.affiliations theirs
    on  theirs.organization_id = mine.organization_id
    and theirs.profile_id <> p_user_id
  join public.profiles p
    on  p.id = theirs.profile_id
    and p.account_status = 'active'
  join public.organizations o
    on o.id = mine.organization_id
  where mine.profile_id = p_user_id
  group by p.id, p.display_name, p.headline, p.avatar_url
  order by shared_count desc, p.display_name;
$$;

grant execute on function public.people_with_shared_affiliations(text) to authenticated;

-- ── 4. vattam_people() — exclude deletion_pending ────────────────────────────
-- (already filters via profiles join — add account_status check)

drop function if exists public.vattam_people(uuid, text);

create function public.vattam_people(p_vattam_id uuid, p_user_id text)
returns table (
  profile_id          text,
  display_name        text,
  headline            text,
  avatar_url          text,
  shared_count        integer,
  shared_org_names    text[],
  shared_vattam_names text[],
  can_help_with       text[],
  availability        text[],
  here_to_learn       boolean,
  want_to_learn       text
)
language sql
security invoker
set search_path = ''
as $$
  with
  members as (
    select vm.profile_id, vm.can_help_with, vm.availability, vm.here_to_learn, vm.want_to_learn
    from public.vattam_members vm
    join public.profiles p on p.id = vm.profile_id and p.account_status = 'active'
    where vm.vattam_id = p_vattam_id
      and vm.profile_id <> p_user_id
  ),
  overlap as (
    select
      theirs.profile_id,
      count(distinct mine.organization_id)::integer      as shared_count,
      array_agg(distinct o.name order by o.name)         as shared_org_names
    from public.affiliations mine
    join public.affiliations theirs
      on  theirs.organization_id = mine.organization_id
      and theirs.profile_id <> p_user_id
    join public.organizations o on o.id = mine.organization_id
    where mine.profile_id = p_user_id
    group by theirs.profile_id
  ),
  shared_vattams as (
    select
      vm_theirs.profile_id,
      array_agg(v.name order by v.name) as shared_vattam_names
    from public.vattam_members vm_mine
    join public.vattam_members vm_theirs
      on  vm_theirs.vattam_id = vm_mine.vattam_id
      and vm_theirs.profile_id <> p_user_id
    join public.vattams v on v.id = vm_mine.vattam_id
    where vm_mine.profile_id = p_user_id
      and vm_mine.vattam_id  <> p_vattam_id
    group by vm_theirs.profile_id
  )
  select
    p.id, p.display_name, p.headline, p.avatar_url,
    coalesce(ov.shared_count,          0)    as shared_count,
    coalesce(ov.shared_org_names,    '{}')   as shared_org_names,
    coalesce(sv.shared_vattam_names, '{}')   as shared_vattam_names,
    m.can_help_with, m.availability, m.here_to_learn, m.want_to_learn
  from members m
  join public.profiles p on p.id = m.profile_id
  left join overlap       ov on ov.profile_id = m.profile_id
  left join shared_vattams sv on sv.profile_id = m.profile_id
  order by shared_count desc, p.display_name;
$$;

grant execute on function public.vattam_people(uuid, text) to authenticated;

-- ── 5. process_scheduled_deletions() — hard delete overdue accounts ──────────
-- Deletes app data; Vercel cron handles auth.users cleanup separately.

create function public.process_scheduled_deletions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted_count integer;
begin
  -- Hard delete profiles whose grace period has expired.
  -- Cascade deletes: affiliations, posts, comments, reactions,
  -- follows, connection_requests, vattam_members, messages, notifications.
  with deleted as (
    delete from public.profiles
    where account_status = 'deletion_pending'
      and scheduled_deletion_at <= now()
    returning id
  )
  select count(*) into deleted_count from deleted;

  return deleted_count;
end;
$$;

-- ── 6. Schedule daily cleanup via pg_cron (runs at 03:00 UTC) ────────────────

select cron.schedule(
  'process-account-deletions',
  '0 3 * * *',
  $$ select public.process_scheduled_deletions(); $$
);

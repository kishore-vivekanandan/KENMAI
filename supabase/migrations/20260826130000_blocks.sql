-- blocks table: one row per blocker→blocked pair.
-- Blocking is one-directional but enforced bidirectionally in RPCs:
-- if A blocks B, neither sees the other in feeds or discovery.

create table public.blocks (
  id         uuid        primary key default gen_random_uuid(),
  blocker_id text        not null references public.profiles(id) on delete cascade,
  blocked_id text        not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint blocks_no_self check (blocker_id <> blocked_id),
  constraint blocks_unique   unique (blocker_id, blocked_id)
);

create index blocks_blocker_idx on public.blocks (blocker_id);
create index blocks_blocked_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;

create policy "Users can manage their own blocks"
  on public.blocks for all
  using ((select auth.uid())::text = blocker_id)
  with check ((select auth.uid())::text = blocker_id);

-- ── feed() — exclude posts from users blocked by or blocking the viewer ──────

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
  with
  blocked as (
    select blocked_id as uid from public.blocks where blocker_id = p_user_id
    union
    select blocker_id as uid from public.blocks where blocked_id = p_user_id
  ),
  graph as (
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
    and p.author_id not in (select uid from blocked)
  order by p.created_at desc
  limit 100;
$$;

grant execute on function public.feed(text) to authenticated;

-- ── people_with_shared_affiliations() — exclude blocked users ────────────────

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
  with blocked as (
    select blocked_id as uid from public.blocks where blocker_id = p_user_id
    union
    select blocker_id as uid from public.blocks where blocked_id = p_user_id
  )
  select
    p.id, p.display_name, p.headline, p.avatar_url,
    count(distinct mine.organization_id)::integer as shared_count,
    array_agg(distinct o.name order by o.name)     as shared_org_names
  from public.affiliations mine
  join public.affiliations theirs
    on  theirs.organization_id = mine.organization_id
    and theirs.profile_id <> p_user_id
  join public.profiles p
    on  p.id = theirs.profile_id
    and p.account_status = 'active'
    and p.id not in (select uid from blocked)
  join public.organizations o on o.id = mine.organization_id
  where mine.profile_id = p_user_id
  group by p.id, p.display_name, p.headline, p.avatar_url
  order by shared_count desc, p.display_name;
$$;

grant execute on function public.people_with_shared_affiliations(text) to authenticated;

-- ── vattam_people() — exclude blocked users ───────────────────────────────────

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
  blocked as (
    select blocked_id as uid from public.blocks where blocker_id = p_user_id
    union
    select blocker_id as uid from public.blocks where blocked_id = p_user_id
  ),
  members as (
    select vm.profile_id, vm.can_help_with, vm.availability, vm.here_to_learn, vm.want_to_learn
    from public.vattam_members vm
    join public.profiles p on p.id = vm.profile_id
      and p.account_status = 'active'
      and p.id not in (select uid from blocked)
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

-- ── get_or_create_conversation() — block check ───────────────────────────────

create or replace function public.get_or_create_conversation(
  p_user_id  text,
  p_other_id text,
  p_admin_id text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id       uuid;
  v_is_admin boolean;
begin
  if p_user_id = p_other_id then
    raise exception 'cannot_message_yourself';
  end if;

  -- Check for block in either direction
  if exists (
    select 1 from public.blocks
    where (blocker_id = p_user_id and blocked_id = p_other_id)
       or (blocker_id = p_other_id and blocked_id = p_user_id)
  ) then
    raise exception 'user_blocked';
  end if;

  v_is_admin := (
    p_admin_id is not null
    and (p_user_id = p_admin_id or p_other_id = p_admin_id)
  );

  if not v_is_admin then
    if not exists (
      select 1 from public.connection_requests
      where status = 'accepted'
        and ((requester_id = p_user_id and addressee_id = p_other_id)
          or (requester_id = p_other_id and addressee_id = p_user_id))
    ) then
      raise exception 'not_connected';
    end if;
  end if;

  insert into public.conversations (participant_a, participant_b)
    values (p_user_id, p_other_id)
    on conflict (least(participant_a, participant_b), greatest(participant_a, participant_b))
    do nothing
    returning id into v_id;

  if v_id is null then
    select id into v_id from public.conversations
    where least(participant_a, participant_b)  = least(p_user_id, p_other_id)
      and greatest(participant_a, participant_b) = greatest(p_user_id, p_other_id);
  end if;

  return v_id;
end;
$$;

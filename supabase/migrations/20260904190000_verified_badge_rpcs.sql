-- Verified badge: expose a derived "is this author verified" boolean from the
-- six person/post RPCs, so surfaces can show a badge next to a name without a
-- second query. "Verified" = the profile has >= 1 affiliation with
-- verification_tier = 'T1' (community-confirmed). Computed live via an EXISTS on
-- affiliations (index-backed on affiliations.profile_id) — NOT the stale unused
-- profiles.is_verified column, which would go stale if the last T1 is removed.
--
-- Return type changes (new column), so DROP + CREATE per RPC — CREATE OR REPLACE
-- cannot change a function's return type. Each body is copied VERBATIM from the
-- current live definition (captured via pg_get_functiondef, which had drifted
-- from the migration history in places — e.g. search_people is plpgsql with the
-- sort/org-filter signature and no shared_vouches); only the new boolean column
-- is appended. All other behaviour (security, search_path, removed_at /
-- account_status filters, presence columns, shared_vouches, intent-only Kalam
-- filter) is preserved exactly.

-- ── feed() — author_is_verified ──────────────────────────────────────────────
drop function if exists public.feed(text);

create function public.feed(p_user_id text)
returns table (
  id             uuid,
  author_id      text,
  author_name    text,
  author_avatar  text,
  body           text,
  intent         text,
  created_at     timestamptz,
  comment_count  integer,
  reaction_count integer,
  my_reaction    text,
  vattam_tags    jsonb,
  author_is_verified boolean
)
language sql
security definer
set search_path = ''
as $$
  with graph as (
    select p_user_id as uid
    union select followee_id from public.follows where follower_id = p_user_id
    union select case when requester_id = p_user_id then addressee_id else requester_id end
    from public.connection_requests where status='accepted' and p_user_id in (requester_id, addressee_id)
  )
  select
    p.id, p.author_id, pr.display_name, pr.avatar_url, p.body, p.intent, p.created_at,
    (select count(*)::integer from public.comments c where c.post_id = p.id and c.removed_at is null),
    (select count(*)::integer from public.reactions r where r.post_id = p.id),
    (select r.kind from public.reactions r where r.post_id = p.id and r.profile_id = p_user_id limit 1),
    coalesce(
      (select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'emoji', v.emoji, 'slug', v.slug))
       from public.post_vattams pv
       join public.vattams v on v.id = pv.vattam_id
       where pv.post_id = p.id),
      '[]'::jsonb
    ),
    exists (select 1 from public.affiliations a where a.profile_id = pr.id and a.verification_tier = 'T1')
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  where p.author_id in (select uid from graph)
    and pr.account_status = 'active'
    and p.removed_at is null
  order by p.created_at desc
  limit 100;
$$;

grant execute on function public.feed(text) to authenticated;

-- ── vattam_feed() (Kalam) — author_is_verified ───────────────────────────────
drop function if exists public.vattam_feed(text, uuid);

create function public.vattam_feed(p_user_id text, p_vattam_id uuid)
returns table (
  id                      uuid,
  author_id               text,
  author_name             text,
  author_avatar           text,
  body                    text,
  intent                  text,
  created_at              timestamptz,
  comment_count           integer,
  reaction_count          integer,
  my_reaction             text,
  author_shared_org_names text[],
  match_score             integer,
  author_is_verified      boolean
)
language sql
security definer
set search_path = ''
as $$
  with
  me as (
    select
      coalesce(array_length(can_help_with, 1), 0) > 0 as can_help,
      'mentorship' = any(availability)                as offers_mentorship,
      here_to_learn                                   as wants_learn,
      length(trim(want_to_learn)) > 0                 as has_learn_text
    from public.vattam_members
    where vattam_id = p_vattam_id and profile_id = p_user_id
  ),
  candidates as (
    select p.id, p.author_id, p.body, p.intent, p.created_at
    from public.posts p
    join public.post_vattams pv on pv.post_id = p.id and pv.vattam_id = p_vattam_id
    join public.profiles pr on pr.id = p.author_id and pr.account_status = 'active'
    where p.intent is not null
  ),
  overlap as (
    select theirs.profile_id as author_id,
           count(distinct mine.organization_id)::integer as shared_count,
           array_agg(distinct o.name order by o.name)     as shared_org_names
    from public.affiliations mine
    join public.affiliations theirs on theirs.organization_id = mine.organization_id
    join public.organizations o on o.id = mine.organization_id
    where mine.profile_id = p_user_id
    group by theirs.profile_id
  )
  select
    c.id,
    c.author_id,
    pr.display_name,
    pr.avatar_url,
    c.body,
    c.intent,
    c.created_at,
    (select count(*)::integer from public.comments cm where cm.post_id = c.id),
    (select count(*)::integer from public.reactions r where r.post_id = c.id),
    (select r.kind from public.reactions r where r.post_id = c.id and r.profile_id = p_user_id limit 1),
    coalesce(ov.shared_org_names, '{}'),
    (
      case
        when c.intent = 'ask'   and (select can_help or offers_mentorship from me) then 10
        when c.intent = 'offer' and (select wants_learn or has_learn_text from me) then 10
        when c.intent = 'share' then 3
        else 1
      end
    )::integer as match_score,
    exists (select 1 from public.affiliations a where a.profile_id = pr.id and a.verification_tier = 'T1')
  from candidates c
  join public.profiles pr on pr.id = c.author_id
  left join overlap ov on ov.author_id = c.author_id
  where
    c.author_id = p_user_id
    or coalesce(ov.shared_count, 0) > 0
  order by match_score desc, coalesce(ov.shared_count, 0) desc, c.created_at desc
  limit 100;
$$;

grant execute on function public.vattam_feed(text, uuid) to authenticated;

-- ── search_posts() — author_is_verified ──────────────────────────────────────
drop function if exists public.search_posts(text, text);

create function public.search_posts(p_user_id text, p_query text default '')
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
  relevance_tier integer,
  author_is_verified boolean
)
language sql
security definer
set search_path = ''
as $$
  with tier1 as (select p_user_id as author_id, 1 as tier),
  tier2 as (
    select followee_id, 2 from public.follows where follower_id = p_user_id
    union all
    select case when requester_id = p_user_id then addressee_id else requester_id end, 2
    from public.connection_requests where status = 'accepted' and p_user_id in (requester_id, addressee_id)
  ),
  tier3 as (
    select distinct theirs.profile_id, 3
    from public.affiliations mine
    join public.affiliations theirs on theirs.organization_id = mine.organization_id
    where mine.profile_id = p_user_id and theirs.profile_id <> p_user_id
  ),
  best_tier as (
    select author_id, min(tier) as tier
    from (select * from tier1 union all select * from tier2 union all select * from tier3) t
    group by author_id
  ),
  q as (select trim(p_query) as v)
  select p.id, p.author_id, pr.display_name, pr.avatar_url, p.body, p.created_at,
    (select count(*)::integer from public.comments c where c.post_id = p.id and c.removed_at is null),
    (select count(*)::integer from public.reactions r where r.post_id = p.id),
    (select r.kind from public.reactions r where r.post_id = p.id and r.profile_id = p_user_id limit 1),
    bt.tier,
    exists (select 1 from public.affiliations a where a.profile_id = pr.id and a.verification_tier = 'T1')
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  join best_tier bt on bt.author_id = p.author_id
  cross join q
  where (q.v = '' or p.body ilike '%' || q.v || '%')
    and pr.account_status = 'active'
    and p.removed_at is null
  order by bt.tier asc, p.created_at desc
  limit 50;
$$;

grant execute on function public.search_posts(text, text) to authenticated;

-- ── people_with_shared_affiliations() — is_verified ──────────────────────────
drop function if exists public.people_with_shared_affiliations(text);

create function public.people_with_shared_affiliations(p_user_id text)
returns table (
  profile_id       text,
  display_name     text,
  headline         text,
  avatar_url       text,
  shared_count     integer,
  shared_org_names text[],
  shared_vouches   integer,
  last_active_at   timestamptz,
  presence_enabled boolean,
  is_verified      boolean
)
language sql
set search_path = ''
as $$
  with blocked as (
    select blocked_id as uid from public.blocks where blocker_id = p_user_id
    union
    select blocker_id as uid from public.blocks where blocked_id = p_user_id
  ),
  vouch_signal as (
    select
      theirs.profile_id,
      count(*)::integer as shared_vouches
    from public.affiliations mine
    join public.affiliations theirs
      on  theirs.organization_id = mine.organization_id
      and theirs.profile_id <> p_user_id
    join public.vouches vc
      on  vc.subject_affiliation_id = theirs.id
      and vc.counts = true
    where mine.profile_id = p_user_id
    group by theirs.profile_id
  )
  select
    p.id, p.display_name, p.headline, p.avatar_url,
    count(distinct mine.organization_id)::integer as shared_count,
    array_agg(distinct o.name order by o.name)     as shared_org_names,
    coalesce(vs.shared_vouches, 0)                 as shared_vouches,
    p.last_active_at, p.presence_enabled,
    exists (select 1 from public.affiliations a where a.profile_id = p.id and a.verification_tier = 'T1')
  from public.affiliations mine
  join public.affiliations theirs
    on  theirs.organization_id = mine.organization_id
    and theirs.profile_id <> p_user_id
  join public.profiles p
    on  p.id = theirs.profile_id
    and p.account_status = 'active'
    and p.id not in (select uid from blocked)
  join public.organizations o on o.id = mine.organization_id
  left join vouch_signal vs on vs.profile_id = p.id
  where mine.profile_id = p_user_id
  group by p.id, p.display_name, p.headline, p.avatar_url, vs.shared_vouches, p.last_active_at, p.presence_enabled
  order by shared_count desc, shared_vouches desc, p.display_name;
$$;

grant execute on function public.people_with_shared_affiliations(text) to authenticated;

-- ── vattam_people() — is_verified ────────────────────────────────────────────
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
  shared_vouches      integer,
  can_help_with       text[],
  availability        text[],
  here_to_learn       boolean,
  want_to_learn       text,
  last_active_at      timestamptz,
  presence_enabled    boolean,
  is_verified         boolean
)
language sql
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
  vouch_signal as (
    select
      theirs.profile_id,
      count(*)::integer as shared_vouches
    from public.affiliations mine
    join public.affiliations theirs
      on  theirs.organization_id = mine.organization_id
      and theirs.profile_id <> p_user_id
    join public.vouches vc
      on  vc.subject_affiliation_id = theirs.id
      and vc.counts = true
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
    coalesce(vs.shared_vouches,        0)    as shared_vouches,
    m.can_help_with, m.availability, m.here_to_learn, m.want_to_learn,
    p.last_active_at, p.presence_enabled,
    exists (select 1 from public.affiliations a where a.profile_id = p.id and a.verification_tier = 'T1')
  from members m
  join public.profiles p on p.id = m.profile_id
  left join overlap        ov on ov.profile_id = m.profile_id
  left join vouch_signal   vs on vs.profile_id = m.profile_id
  left join shared_vattams sv on sv.profile_id = m.profile_id
  order by shared_count desc, shared_vouches desc, p.display_name;
$$;

grant execute on function public.vattam_people(uuid, text) to authenticated;

-- ── search_people() — is_verified (plpgsql, sort/org-filter signature) ───────
drop function if exists public.search_people(text, text, text, text, text);

create function public.search_people(
  p_user_id text,
  p_query text default '',
  p_sort text default 'shared',
  p_org_type text default null,
  p_org_name text default null
)
returns table (
  profile_id       text,
  display_name     text,
  headline         text,
  avatar_url       text,
  shared_count     integer,
  shared_org_names text[],
  last_active_at   timestamptz,
  presence_enabled boolean,
  is_verified      boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare v_q text := trim(p_query);
begin
  return query
  select p.id, p.display_name, p.headline, p.avatar_url,
    count(distinct mine.organization_id)::integer,
    array_agg(distinct o.name order by o.name),
    p.last_active_at, p.presence_enabled,
    exists (select 1 from public.affiliations a where a.profile_id = p.id and a.verification_tier = 'T1')
  from public.affiliations mine
  join public.affiliations theirs on theirs.organization_id = mine.organization_id and theirs.profile_id <> p_user_id
  join public.profiles p on p.id = theirs.profile_id
  join public.organizations o on o.id = mine.organization_id
  where mine.profile_id = p_user_id
    and p.account_status = 'active'
    and (v_q = '' or p.display_name ilike '%'||v_q||'%' or p.headline ilike '%'||v_q||'%')
    and (p_org_type is null or o.kind = p_org_type)
    and (p_org_name is null or trim(p_org_name) = '' or o.name ilike '%'||trim(p_org_name)||'%')
  group by p.id, p.display_name, p.headline, p.avatar_url, p.last_active_at, p.presence_enabled
  order by
    case when p_sort='shared' then count(distinct mine.organization_id)::integer end desc,
    case when p_sort='recent' then max(theirs.created_at) end desc,
    case when p_sort='alpha' then p.display_name end asc,
    p.display_name asc;
end;$$;

grant execute on function public.search_people(text, text, text, text, text) to authenticated;

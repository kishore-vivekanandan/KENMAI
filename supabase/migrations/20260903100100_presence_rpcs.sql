-- Presence on person-list RPCs: both vattam_people and
-- people_with_shared_affiliations must return last_active_at + presence_enabled
-- so callers can render a presence dot without a second query. Return type
-- changes, so DROP + CREATE (CREATE OR REPLACE cannot change the return type).
--
-- Bodies are copied verbatim from 20260826130000_blocks.sql (the latest
-- redefinition — keep security invoker, empty search_path, schema-qualified
-- refs, and the blocks + account_status='active' filters). Only the two presence
-- columns are added to the RETURNS TABLE and the final select.

-- ── vattam_people() — add presence columns (the live person-list surface) ─────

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
  want_to_learn       text,
  last_active_at      timestamptz,
  presence_enabled    boolean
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
    m.can_help_with, m.availability, m.here_to_learn, m.want_to_learn,
    p.last_active_at, p.presence_enabled
  from members m
  join public.profiles p on p.id = m.profile_id
  left join overlap       ov on ov.profile_id = m.profile_id
  left join shared_vattams sv on sv.profile_id = m.profile_id
  order by shared_count desc, p.display_name;
$$;

grant execute on function public.vattam_people(uuid, text) to authenticated;

-- ── people_with_shared_affiliations() — add presence columns ─────────────────

drop function if exists public.people_with_shared_affiliations(text);

create function public.people_with_shared_affiliations(p_user_id text)
returns table (
  profile_id       text,
  display_name     text,
  headline         text,
  avatar_url       text,
  shared_count     integer,
  shared_org_names text[],
  last_active_at   timestamptz,
  presence_enabled boolean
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
    array_agg(distinct o.name order by o.name)     as shared_org_names,
    p.last_active_at, p.presence_enabled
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
  group by p.id, p.display_name, p.headline, p.avatar_url, p.last_active_at, p.presence_enabled
  order by shared_count desc, p.display_name;
$$;

grant execute on function public.people_with_shared_affiliations(text) to authenticated;

-- vattam_people — members of a vattam other than the current user, ranked by
-- affiliation overlap. Members with no shared affiliations appear last (shared_count = 0).
create function public.vattam_people(p_vattam_id uuid)
returns table (
  profile_id       text,
  display_name     text,
  headline         text,
  avatar_url       text,
  shared_count     integer,
  shared_org_names text[],
  can_help_with    text[],
  availability     text[]
)
language sql
security invoker
set search_path = ''
as $$
  with me as (select auth.uid()::text as uid),
  -- All members of the requested vattam except the current user
  members as (
    select vm.profile_id, vm.can_help_with, vm.availability
    from public.vattam_members vm
    cross join me
    where vm.vattam_id = p_vattam_id
      and vm.profile_id <> me.uid
  ),
  -- Affiliation overlap: current user's orgs intersected with each member's orgs
  overlap as (
    select
      theirs.profile_id,
      count(distinct mine.organization_id)::integer      as shared_count,
      array_agg(distinct o.name order by o.name)         as shared_org_names
    from public.affiliations mine
    cross join me
    join public.affiliations theirs
      on  theirs.organization_id = mine.organization_id
      and theirs.profile_id <> me.uid
    join public.organizations o on o.id = mine.organization_id
    where mine.profile_id = me.uid
    group by theirs.profile_id
  )
  select
    p.id,
    p.display_name,
    p.headline,
    p.avatar_url,
    coalesce(ov.shared_count,     0)    as shared_count,
    coalesce(ov.shared_org_names, '{}') as shared_org_names,
    m.can_help_with,
    m.availability
  from members m
  join public.profiles p on p.id = m.profile_id
  -- LEFT JOIN so members with no affiliation overlap still appear
  left join overlap ov on ov.profile_id = m.profile_id
  order by shared_count desc, p.display_name;
$$;

grant execute on function public.vattam_people(uuid) to authenticated;

-- Add want_to_learn to vattam_people RPC output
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
    p.id,
    p.display_name,
    p.headline,
    p.avatar_url,
    coalesce(ov.shared_count,          0)    as shared_count,
    coalesce(ov.shared_org_names,    '{}')   as shared_org_names,
    coalesce(sv.shared_vattam_names, '{}')   as shared_vattam_names,
    m.can_help_with,
    m.availability,
    m.here_to_learn,
    m.want_to_learn
  from members m
  join public.profiles p on p.id = m.profile_id
  left join overlap       ov on ov.profile_id = m.profile_id
  left join shared_vattams sv on sv.profile_id = m.profile_id
  order by shared_count desc, p.display_name;
$$;

grant execute on function public.vattam_people(uuid, text) to authenticated;

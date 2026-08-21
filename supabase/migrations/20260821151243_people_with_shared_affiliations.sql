-- people_with_shared_affiliations — the discovery feed's core query.
--
-- KENMAI connects people on the basis of a *shared affiliation* — the same
-- company, university, school, etc. — regardless of whether their times there
-- overlapped or whether they ever met. This returns every other person who
-- shares at least one organization with the current user.

create function public.people_with_shared_affiliations()
returns table (
  profile_id       uuid,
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
    on theirs.organization_id = mine.organization_id
   and theirs.profile_id <> mine.profile_id
  join public.profiles p
    on p.id = theirs.profile_id
  join public.organizations o
    on o.id = mine.organization_id
  where mine.profile_id = (select auth.uid())
  group by p.id, p.display_name, p.headline, p.avatar_url
  order by shared_count desc, p.display_name;
$$;

comment on function public.people_with_shared_affiliations() is
  'Other profiles sharing >= 1 organization with the current user, with the '
  'count and names of shared organizations, most-shared first.';

grant execute on function public.people_with_shared_affiliations() to authenticated;

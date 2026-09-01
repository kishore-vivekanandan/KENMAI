-- Hide suspended (and deletion_pending) users from People search.
--
-- search_people surfaced anyone sharing an affiliation regardless of account
-- status — so a suspended user still appeared in search. Add the
-- `account_status = 'active'` filter, matching feed/discovery/vattam.
--
-- NOTE: this captures the TRUE live definition of search_people, which had
-- drifted from the migrations (a plpgsql SECURITY DEFINER version taking
-- p_user_id, applied out-of-band). Reconciled here.

create or replace function public.search_people(
  p_user_id  text,
  p_query    text default '',
  p_sort     text default 'shared',
  p_org_type text default null,
  p_org_name text default null
)
returns table (
  profile_id       text,
  display_name     text,
  headline         text,
  avatar_url       text,
  shared_count     integer,
  shared_org_names text[]
)
language plpgsql
security definer
set search_path = ''
as $function$
declare v_q text := trim(p_query);
begin
  return query
  select p.id, p.display_name, p.headline, p.avatar_url,
    count(distinct mine.organization_id)::integer,
    array_agg(distinct o.name order by o.name)
  from public.affiliations mine
  join public.affiliations theirs on theirs.organization_id = mine.organization_id and theirs.profile_id <> p_user_id
  join public.profiles p on p.id = theirs.profile_id
  join public.organizations o on o.id = mine.organization_id
  where mine.profile_id = p_user_id
    and p.account_status = 'active'
    and (v_q = '' or p.display_name ilike '%'||v_q||'%' or p.headline ilike '%'||v_q||'%')
    and (p_org_type is null or o.kind = p_org_type)
    and (p_org_name is null or trim(p_org_name) = '' or o.name ilike '%'||trim(p_org_name)||'%')
  group by p.id, p.display_name, p.headline, p.avatar_url
  order by
    case when p_sort='shared' then count(distinct mine.organization_id)::integer end desc,
    case when p_sort='recent' then max(theirs.created_at) end desc,
    case when p_sort='alpha' then p.display_name end asc,
    p.display_name asc;
end;$function$;

-- search_org_members also surfaces people (org member expansion in search) and
-- likewise had no status filter. Same reconciliation of a live-only definition.
create or replace function public.search_org_members(
  p_user_id text,
  p_org_id  uuid,
  p_limit   integer default 10,
  p_offset  integer default 0
)
returns table (profile_id text, display_name text, headline text, avatar_url text)
language sql
security definer
set search_path = ''
as $function$
  with peers as (
    select distinct theirs.profile_id
    from public.affiliations mine
    join public.affiliations theirs on theirs.organization_id = mine.organization_id
    where mine.profile_id = p_user_id and theirs.profile_id <> p_user_id
  )
  select p.id, p.display_name, p.headline, p.avatar_url
  from public.profiles p
  join public.affiliations a on a.profile_id = p.id and a.organization_id = p_org_id
  join peers on peers.profile_id = p.id
  where p.account_status = 'active'
  order by p.display_name limit p_limit offset p_offset;
$function$;

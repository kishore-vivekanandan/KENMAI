-- Presence on People search: search_people must return last_active_at +
-- presence_enabled so the results can show a presence dot without a second
-- query. Return type changes, so DROP + CREATE (CREATE OR REPLACE cannot change
-- the return type). Body is otherwise verbatim from
-- 20260901150000_search_people_hide_suspended.sql (the live definition —
-- plpgsql SECURITY DEFINER, account_status='active' filter kept).
--
-- search_org_members and the typeahead are intentionally left without presence:
-- org-member expansion and the transient search dropdown are secondary surfaces.

drop function if exists public.search_people(text, text, text, text, text);

create function public.search_people(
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
  shared_org_names text[],
  last_active_at   timestamptz,
  presence_enabled boolean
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
    array_agg(distinct o.name order by o.name),
    p.last_active_at, p.presence_enabled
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
end;$function$;

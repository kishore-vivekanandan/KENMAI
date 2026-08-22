-- ============================================================
-- Search: GIN indices + RPCs
-- ============================================================

-- ── GIN full-text indices ─────────────────────────────────────
create index if not exists profiles_fts_idx
  on public.profiles
  using gin(to_tsvector('simple',
    coalesce(display_name, '') || ' ' || coalesce(headline, '')));

create index if not exists organizations_fts_idx
  on public.organizations
  using gin(to_tsvector('simple', coalesce(name, '')));

create index if not exists posts_fts_idx
  on public.posts
  using gin(to_tsvector('simple', coalesce(body, '')));

-- ── search_people ─────────────────────────────────────────────
create function public.search_people(
  p_query    text    default '',
  p_sort     text    default 'shared',
  p_org_type text    default null,
  p_org_name text    default null
)
returns table (
  profile_id       uuid,
  display_name     text,
  headline         text,
  avatar_url       text,
  shared_count     integer,
  shared_org_names text[]
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_q  text := trim(p_query);
begin
  return query
  select
    p.id,
    p.display_name,
    p.headline,
    p.avatar_url,
    count(distinct mine.organization_id)::integer            as shared_count,
    array_agg(distinct o.name order by o.name)               as shared_org_names
  from public.affiliations mine
  join public.affiliations theirs
    on theirs.organization_id = mine.organization_id
   and theirs.profile_id <> v_me
  join public.profiles p  on p.id = theirs.profile_id
  join public.organizations o on o.id = mine.organization_id
  where mine.profile_id = v_me
    and (v_q = ''
         or p.display_name ilike '%' || v_q || '%'
         or p.headline     ilike '%' || v_q || '%')
    and (p_org_type is null or o.kind = p_org_type)
    and (p_org_name is null or trim(p_org_name) = ''
         or o.name ilike '%' || trim(p_org_name) || '%')
  group by p.id, p.display_name, p.headline, p.avatar_url
  order by
    case when p_sort = 'shared' then count(distinct mine.organization_id)::integer end desc,
    case when p_sort = 'recent' then max(theirs.created_at) end desc,
    case when p_sort = 'alpha'  then p.display_name end asc,
    p.display_name asc;
end;
$$;

grant execute on function public.search_people(text, text, text, text) to authenticated;

-- ── search_posts ──────────────────────────────────────────────
create function public.search_posts(p_query text default '')
returns table (
  id             uuid,
  author_id      uuid,
  author_name    text,
  author_avatar  text,
  body           text,
  created_at     timestamptz,
  comment_count  integer,
  reaction_count integer,
  my_reaction    text,
  relevance_tier integer
)
language sql
security invoker
set search_path = ''
as $$
  with me as (select auth.uid() as uid),
  tier1 as (
    select uid as author_id, 1 as tier from me
  ),
  tier2 as (
    select f.followee_id as author_id, 2 as tier
    from public.follows f, me where f.follower_id = me.uid
    union all
    select
      case when cr.requester_id = me.uid then cr.addressee_id else cr.requester_id end,
      2
    from public.connection_requests cr, me
    where cr.status = 'accepted'
      and me.uid in (cr.requester_id, cr.addressee_id)
  ),
  tier3 as (
    select distinct theirs.profile_id as author_id, 3 as tier
    from public.affiliations mine
    join public.affiliations theirs on theirs.organization_id = mine.organization_id
    cross join me
    where mine.profile_id = me.uid and theirs.profile_id <> me.uid
  ),
  best_tier as (
    select author_id, min(tier) as tier
    from (
      select author_id, tier from tier1
      union all
      select author_id, tier from tier2
      union all
      select author_id, tier from tier3
    ) t
    group by author_id
  ),
  q as (select trim(p_query) as v)
  select
    p.id,
    p.author_id,
    pr.display_name,
    pr.avatar_url,
    p.body,
    p.created_at,
    (select count(*)::integer from public.comments c where c.post_id = p.id),
    (select count(*)::integer from public.reactions r where r.post_id = p.id),
    (select r.kind from public.reactions r
       where r.post_id = p.id and r.profile_id = (select uid from me)
       limit 1),
    bt.tier
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  join best_tier bt on bt.author_id = p.author_id
  cross join q
  where (q.v = '' or p.body ilike '%' || q.v || '%')
  order by bt.tier asc, p.created_at desc
  limit 50;
$$;

grant execute on function public.search_posts(text) to authenticated;

-- ── search_orgs ───────────────────────────────────────────────
create function public.search_orgs(p_query text default '')
returns table (
  organization_id   uuid,
  organization_name text,
  organization_kind text,
  member_count      integer
)
language sql
security invoker
set search_path = ''
as $$
  with me as (select auth.uid() as uid),
  my_org_ids as (
    select distinct organization_id
    from public.affiliations, me
    where profile_id = me.uid
  ),
  peers as (
    select distinct theirs.profile_id
    from public.affiliations mine
    join public.affiliations theirs on theirs.organization_id = mine.organization_id
    cross join me
    where mine.profile_id = me.uid and theirs.profile_id <> me.uid
  ),
  q as (select trim(p_query) as v)
  select
    o.id,
    o.name,
    o.kind,
    count(distinct a.profile_id)::integer as member_count
  from public.organizations o
  join public.affiliations a on a.organization_id = o.id
  join peers on peers.profile_id = a.profile_id
  cross join q
  where o.id in (select organization_id from my_org_ids)
    and (q.v = '' or o.name ilike '%' || q.v || '%')
  group by o.id, o.name, o.kind
  order by member_count desc, o.name asc;
$$;

grant execute on function public.search_orgs(text) to authenticated;

-- ── search_org_members ────────────────────────────────────────
create function public.search_org_members(
  p_org_id uuid,
  p_limit  integer default 10,
  p_offset integer default 0
)
returns table (
  profile_id   uuid,
  display_name text,
  headline     text,
  avatar_url   text
)
language sql
security invoker
set search_path = ''
as $$
  with me as (select auth.uid() as uid),
  peers as (
    select distinct theirs.profile_id
    from public.affiliations mine
    join public.affiliations theirs on theirs.organization_id = mine.organization_id
    cross join me
    where mine.profile_id = me.uid and theirs.profile_id <> me.uid
  )
  select p.id, p.display_name, p.headline, p.avatar_url
  from public.profiles p
  join public.affiliations a on a.profile_id = p.id and a.organization_id = p_org_id
  join peers on peers.profile_id = p.id
  order by p.display_name asc
  limit p_limit offset p_offset;
$$;

grant execute on function public.search_org_members(uuid, integer, integer) to authenticated;

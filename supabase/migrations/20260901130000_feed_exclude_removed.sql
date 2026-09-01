-- Exclude admin-removed posts/comments (removed_at is not null) from every read
-- path that surfaces content for display. Return types are unchanged, so
-- CREATE OR REPLACE is safe (no DROP needed).
--
-- NOTE: this captures the TRUE live definition of search_posts, which had
-- drifted from the migrations — the live function is
-- search_posts(p_user_id text, p_query text) SECURITY DEFINER (hand-applied,
-- never migrated), not the search_posts(p_query) auth.uid() version in
-- 20260822210000_search.sql. We reconcile it here and, while doing so, add the
-- previously-missing `account_status = 'active'` filter so suspended/deleting
-- authors' posts stop appearing in search too.

-- ── feed() ────────────────────────────────────────────────────────────────────
create or replace function public.feed(p_user_id text)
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
    )
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  where p.author_id in (select uid from graph)
    and pr.account_status = 'active'
    and p.removed_at is null
  order by p.created_at desc
  limit 100;
$$;

-- ── vattam_feed() (the Kalam surface) ───────────────────────────────────────────
create or replace function public.vattam_feed(p_user_id text, p_vattam_id uuid)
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
  match_score             integer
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
    where p.removed_at is null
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
    (select count(*)::integer from public.comments cm where cm.post_id = c.id and cm.removed_at is null),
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
    )::integer as match_score
  from candidates c
  join public.profiles pr on pr.id = c.author_id
  left join overlap ov on ov.author_id = c.author_id
  where
    c.author_id = p_user_id
    or coalesce(ov.shared_count, 0) > 0
  order by match_score desc, coalesce(ov.shared_count, 0) desc, c.created_at desc
  limit 100;
$$;

-- ── search_posts() (reconciled to the live signature) ───────────────────────────
create or replace function public.search_posts(p_user_id text, p_query text default '')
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
  relevance_tier integer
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
    bt.tier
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

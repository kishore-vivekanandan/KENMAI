-- vattam_feed: the "Kalam" surface for a Vattam — affiliation-gated, intent-reciprocal.
--
-- This is deliberately NOT a Facebook-group wall. Rules:
--   1. HARD affiliation gate: the caller only sees a post if they share >= 1
--      organization (affiliation) with the author. Own posts always included.
--      No shared past => not shown, regardless of intent or recency.
--   2. Reciprocal intent score WITHIN the gated set:
--        - post intent 'ask'   + caller can help here (mentorship availability
--          or non-empty can_help_with in this Vattam) => boost
--        - post intent 'offer' + caller wants to learn here (here_to_learn or
--          non-empty want_to_learn in this Vattam)     => boost
--        - 'share' gets a small base weight
--   3. Ordering: match_score desc, shared-affiliation count desc, created_at desc.
--      Recency is only a final tiebreak — never the primary signal.
--
-- security definer + empty search_path, consistent with feed(). Takes explicit
-- p_user_id text (auth.uid() is null under the service role).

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
  match_score             integer
)
language sql
security definer
set search_path = ''
as $$
  with
  -- The caller's membership row in THIS Vattam (their help/learn intent here).
  me as (
    select
      coalesce(array_length(can_help_with, 1), 0) > 0 as can_help,
      'mentorship' = any(availability)                as offers_mentorship,
      here_to_learn                                   as wants_learn,
      length(trim(want_to_learn)) > 0                 as has_learn_text
    from public.vattam_members
    where vattam_id = p_vattam_id and profile_id = p_user_id
  ),
  -- Posts tagged to this Vattam by active authors.
  candidates as (
    select p.id, p.author_id, p.body, p.intent, p.created_at
    from public.posts p
    join public.post_vattams pv on pv.post_id = p.id and pv.vattam_id = p_vattam_id
    join public.profiles pr on pr.id = p.author_id and pr.account_status = 'active'
  ),
  -- Shared-affiliation count between caller and each author (the hard gate).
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
      -- Reciprocal intent scoring (only meaningful within the gated set).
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
    c.author_id = p_user_id                    -- always see your own posts
    or coalesce(ov.shared_count, 0) > 0        -- HARD gate: must share an affiliation
  order by match_score desc, coalesce(ov.shared_count, 0) desc, c.created_at desc
  limit 100;
$$;

grant execute on function public.vattam_feed(text, uuid) to authenticated;

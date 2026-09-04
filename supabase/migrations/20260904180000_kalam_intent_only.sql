-- vattam_feed: make the Kalam intent-only.
--
-- The Kalam is the intent-driven surface ("asks, offers & shares") — not a
-- wall of every Vattam-tagged post. Previously `candidates` pulled every post
-- tagged to the Vattam and `intent` only affected ranking, so a PLAIN tagged
-- post (intent null) appeared in the Kalam. That also leaked past the slice-8
-- trust gate: a T0 author is blocked from *intent* posts, but their plain
-- tagged post still surfaced here.
--
-- Fix: only posts with an intent (ask/offer/share) belong in the Kalam. This
-- makes the surface coherent with its own header AND with the T1 gate — since
-- only T1 authors can create intent posts, only confirmed people appear here.
-- Applies to the caller's own posts too (no plain-post exception), so the Kalam
-- is uniformly intent-only. Return type unchanged → CREATE OR REPLACE.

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
  -- Posts tagged to this Vattam by active authors, WITH an intent — a plain
  -- tagged post (intent null) is feed content, not a Kalam post.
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

grant execute on function public.vattam_feed(text, uuid) to authenticated;

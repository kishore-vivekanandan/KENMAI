-- ── people_with_shared_affiliations() — restore shared_vouches + fix skill match ──
--
-- The prior "smarter ranking" migration (20260915141711) rewrote this RPC to add
-- matching_skills / value_score, but in doing so it DROPPED the shared_vouches
-- column that 20260904170000_vouch_weighted_ranking.sql had added — a silent
-- regression: SharedPerson still declares shared_vouches, so the field was
-- undefined at runtime and the vouch-weighted ranking signal was lost. This
-- restores shared_vouches and folds it back into the ranking.
--
-- Also fixes two scoring bugs in the skill overlap:
--   1. array_agg(s) did not dedupe → a candidate listing the same skill twice
--      double-counted, inflating value_score. Now array_agg(distinct ...).
--   2. Skill/interest matching was case-sensitive ("React" ≠ "react"). Since
--      skills/interests are free-form text, real overlaps were under-counted.
--      Now matched case-insensitively via lower().
--
-- Return type changes (shared_vouches re-added), so DROP + CREATE — CREATE OR
-- REPLACE cannot change a function's return type.

drop function if exists public.people_with_shared_affiliations(text);

create function public.people_with_shared_affiliations(p_user_id text)
returns table (
  profile_id       text,
  display_name     text,
  headline         text,
  avatar_url       text,
  shared_count     integer,
  shared_org_names text[],
  shared_vouches   integer,
  matching_skills  text[], -- caller's interests that matched this person's skills
  value_score      integer, -- combined rank score: shared_count + vouches + skill overlap
  last_active_at   timestamptz,
  presence_enabled boolean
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
  -- Caller's interests once, lower-cased for case-insensitive overlap.
  caller_interests as (
    select array_agg(distinct lower(i)) as interests
    from public.profile_skills, unnest(interests) i
    where profile_id = p_user_id
  ),
  -- People who share at least one organization with the caller.
  candidates as (
    select
      p.id, p.display_name, p.headline, p.avatar_url, p.last_active_at, p.presence_enabled,
      count(distinct mine.organization_id)::integer as shared_count,
      array_agg(distinct o.name order by o.name)     as shared_org_names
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
  ),
  -- Counted (anchored) vouches on each candidate's affiliations to the shared orgs.
  vouch_signal as (
    select
      theirs.profile_id,
      count(*)::integer as shared_vouches
    from public.affiliations mine
    join public.affiliations theirs
      on  theirs.organization_id = mine.organization_id
      and theirs.profile_id <> p_user_id
    join public.vouches vc
      on  vc.subject_affiliation_id = theirs.id
      and vc.counts = true
    where mine.profile_id = p_user_id
    group by theirs.profile_id
  ),
  -- Distinct candidate skills that match the caller's interests (case-insensitive).
  -- Skills are preserved in their original casing for display; matching is folded.
  skill_matches as (
    select
      c.id as profile_id,
      (
        select array_agg(distinct s)
        from unnest(ps.skills) s
        where lower(s) = any (select unnest(interests) from caller_interests)
      ) as matched_skills
    from candidates c
    join public.profile_skills ps on ps.profile_id = c.id
  )
  select
    c.id, c.display_name, c.headline, c.avatar_url,
    c.shared_count,
    c.shared_org_names,
    coalesce(vs.shared_vouches, 0)             as shared_vouches,
    coalesce(sm.matched_skills, '{}')          as matching_skills,
    (
      c.shared_count
      + coalesce(vs.shared_vouches, 0)
      + (cardinality(coalesce(sm.matched_skills, '{}')) * 5)
    )::integer                                 as value_score,
    c.last_active_at, c.presence_enabled
  from candidates c
  left join vouch_signal vs on vs.profile_id = c.id
  left join skill_matches sm on sm.profile_id = c.id
  order by value_score desc, shared_count desc, c.display_name;
$$;

grant execute on function public.people_with_shared_affiliations(text) to authenticated;

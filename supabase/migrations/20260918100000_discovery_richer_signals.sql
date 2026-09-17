-- ── Richer affiliation matching in discovery: shared Vattams, want_to_learn ──
--
-- Closes the open scope of the roadmap item "Stronger affiliation matching in
-- discovery" (skill/interest overlap already shipped in 20260915160000):
--   1. shared Vattams (other circles both belong to) — a strong "same community"
--      signal, weighted 3x in people_with_shared_affiliations; also added to
--      vattam_people's ORDER BY (it already returned the names for display,
--      they just never ranked).
--   2. want_to_learn overlap — the mentorship payoff signal. want_to_learn is
--      free-form prose (not a comma list), so an interest counts if it appears
--      as whole word(s) in their want_to_learn — case-insensitive, with \y
--      word boundaries so punctuation like "/" and "-" count as boundaries
--      ("ai" matches "AI/ML"). Weighted 5x per distinct interest, same weight
--      as a matched skill. The matched interests are returned for display.
--   3. post_topics — a post tagged ##topic lands in its parent Vattam's Kalam
--      (post_vattams) already, which the affiliation gate already rewards; this
--      migration does NOT add topic-based person ranking — at alpha scale topic
--      data is sparse and would be noise. Tracked in the decisions log.
--
-- Both RPCs change return types (new columns / order change), so DROP + CREATE
-- — CREATE OR REPLACE cannot change a function's return type.
--
-- Bodies copied from the LIVE definitions (20260915160000 for
-- people_with_shared_affiliations; vattam_people as of the presence/vouch
-- migrations) — the repo's migration history has drifted before (see the
-- verified_badge_rpcs and discovery_smarter_ranking incidents in the
-- decisions log).

drop function if exists public.people_with_shared_affiliations(text);

create function public.people_with_shared_affiliations(p_user_id text)
returns table (
  profile_id          text,
  display_name        text,
  headline            text,
  avatar_url          text,
  shared_count        integer,
  shared_org_names    text[],
  shared_vouches      integer,
  matching_skills     text[], -- caller's interests that matched this person's skills
  shared_vattam_names text[], -- circles both belong to
  matching_topics     text[], -- caller's interests that overlap this person's want_to_learn
  value_score         integer, -- shared_count + vouches + 5x(skills + topics) + 3x vattams
  last_active_at      timestamptz,
  presence_enabled    boolean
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
  ),
  -- Circles (Vattams) the caller and the candidate both belong to.
  vattam_shares as (
    select
      vm_theirs.profile_id,
      array_agg(v.name order by v.name) as shared_vattam_names
    from public.vattam_members vm_mine
    join public.vattam_members vm_theirs
      on  vm_theirs.vattam_id = vm_mine.vattam_id
      and vm_theirs.profile_id <> p_user_id
    join public.vattams v on v.id = vm_mine.vattam_id
    where vm_mine.profile_id = p_user_id
    group by vm_theirs.profile_id
  ),
  -- want_to_learn overlap: an interest counts if it appears as whole word(s)
  -- in the candidate's want_to_learn (case-insensitive, \y word boundaries).
  -- Interests are preserved in their original casing for display.
  topic_matches as (
    select
      c.id as profile_id,
      (select array_agg(distinct ci.i)
        from public.vattam_members vm
        cross join lateral (
          select i
          from public.profile_skills ps, unnest(ps.interests) i
          where ps.profile_id = p_user_id
        ) ci(i)
        where vm.profile_id = c.id
          and vm.want_to_learn is not null
          and lower(vm.want_to_learn) ~* ('\\y' || lower(ci.i) || '\\y')
      ) as matched_topics
    from candidates c
  )
  select
    c.id, c.display_name, c.headline, c.avatar_url,
    c.shared_count,
    c.shared_org_names,
    coalesce(vs.shared_vouches, 0)             as shared_vouches,
    coalesce(sm.matched_skills, '{}')          as matching_skills,
    coalesce(vs2.shared_vattam_names, '{}')    as shared_vattam_names,
    coalesce(tm.matched_topics, '{}')          as matching_topics,
    (
      c.shared_count
      + coalesce(vs.shared_vouches, 0)
      + (cardinality(coalesce(sm.matched_skills, '{}')) * 5)
      + (cardinality(coalesce(tm.matched_topics, '{}')) * 5)
      + (cardinality(coalesce(vs2.shared_vattam_names, '{}')) * 3)
    )::integer                                 as value_score,
    c.last_active_at, c.presence_enabled
  from candidates c
  left join vouch_signal   vs  on vs.profile_id = c.id
  left join skill_matches  sm  on sm.profile_id = c.id
  left join vattam_shares  vs2 on vs2.profile_id = c.id
  left join topic_matches  tm  on tm.profile_id = c.id
  order by value_score desc, shared_count desc, c.display_name;
$$;

grant execute on function public.people_with_shared_affiliations(text) to authenticated;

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
  shared_vouches      integer,
  can_help_with       text[],
  availability        text[],
  here_to_learn       boolean,
  want_to_learn       text,
  last_active_at      timestamptz,
  presence_enabled    boolean,
  is_verified         boolean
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
  members as (
    select vm.profile_id, vm.can_help_with, vm.availability, vm.here_to_learn, vm.want_to_learn
    from public.vattam_members vm
    join public.profiles p on p.id = vm.profile_id
      and p.account_status = 'active'
      and p.id not in (select uid from blocked)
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
    p.id, p.display_name, p.headline, p.avatar_url,
    coalesce(ov.shared_count,          0)    as shared_count,
    coalesce(ov.shared_org_names,    '{}')   as shared_org_names,
    coalesce(sv.shared_vattam_names, '{}')   as shared_vattam_names,
    coalesce(vs.shared_vouches,        0)    as shared_vouches,
    m.can_help_with, m.availability, m.here_to_learn, m.want_to_learn,
    p.last_active_at, p.presence_enabled,
    exists (select 1 from public.affiliations a where a.profile_id = p.id and a.verification_tier = 'T1')
  from members m
  join public.profiles p on p.id = m.profile_id
  left join overlap        ov on ov.profile_id = m.profile_id
  left join vouch_signal   vs on vs.profile_id = m.profile_id
  left join shared_vattams sv on sv.profile_id = m.profile_id
  order by shared_count desc,
           cardinality(coalesce(sv.shared_vattam_names, '{}')) desc,
           shared_vouches desc,
           p.display_name;
$$;

grant execute on function public.vattam_people(uuid, text) to authenticated;

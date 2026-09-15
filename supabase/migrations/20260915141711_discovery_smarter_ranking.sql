-- ── people_with_shared_affiliations() — Smarter Ranking ──────────────────────
-- Goal: Boost users who have skills that match the caller's interests.
-- Risk: Low. Additive changes only.

drop function if exists public.people_with_shared_affiliations(text);

create function public.people_with_shared_affiliations(p_user_id text)
returns table (
  profile_id       text,
  display_name     text,
  headline         text,
  avatar_url       text,
  shared_count     integer,
  shared_org_names text[],
  matching_skills  text[], -- New: laest skills that matched caller's interests
  value_score      integer, -- New: calculated rank score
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
  -- Get caller's interests once
  caller_interests as (
    select interests from public.profile_skills where profile_id = p_user_id
  ),
  -- Find people with shared orgs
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
  -- Calculate skill overlap for these candidates
  skill_matches as (
    select 
      c.id as profile_id,
      -- Intersection of caller's interests and their skills
      (select array_agg(s) from unnest(ps.skills) s where s = any(
        select unnest(interests) from caller_interests
      )) as matched_skills
    from candidates c
    join public.profile_skills ps on ps.profile_id = c.id
  )
  select
    c.id, c.display_name, c.headline, c.avatar_url,
    c.shared_count,
    c.shared_org_names,
    coalesce(sm.matched_skills, '{}') as matching_skills,
    -- Score = shared_count + (overlap_count * 5)
    (c.shared_count + (cardinality(coalesce(sm.matched_skills, '{}')) * 5))::integer as value_score,
    c.last_active_at, c.presence_enabled
  from candidates c
  left join skill_matches sm on sm.profile_id = c.id
  order by value_score desc, shared_count desc, c.display_name;
$$;

grant execute on function public.people_with_shared_affiliations(text) to authenticated;

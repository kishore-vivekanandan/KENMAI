-- ── Vattam People: hard affiliation gate (was soft rank-only) ──
--
-- vattam_people() drove off the Vattam's full membership (`members` CTE) and
-- attached the caller's shared-affiliation overlap via LEFT JOIN, using it only
-- for ORDER BY. Result: members the caller shares NO organization with were
-- still listed (shared_count = 0, sorted last) — inconsistent with every other
-- person surface (discovery People, Kalam posts, org members), all of which are
-- hard-gated on ≥1 shared affiliation.
--
-- Fix: make `overlap` an inner join so only members sharing ≥1 organization
-- with the caller are returned. The shared-affiliation primitive becomes
-- load-bearing (not just a sort weight) on the Vattam People surface, matching
-- the product direction: a Vattam is a place you meet *affiliated* people, not
-- a public directory of its membership.
--
-- Return type is unchanged, so CREATE OR REPLACE is safe. Body is the live
-- definition as of 20260918100000 (verified via pg_get_functiondef before this
-- migration) with a single change: `left join overlap` → `join overlap`.
-- `coalesce(ov.shared_count, 0)` is now dead but kept to minimize the diff.
--
-- Empty state already exists on the client (VattamPage EmptyPeopleState:
-- "No one in your affiliation network has joined this Vattam yet") — a caller
-- with no co-affiliated members now sees it instead of a list of strangers.
-- Verification: supabase/tests/verify_vattam_people_gate.sql

create or replace function public.vattam_people(p_vattam_id uuid, p_user_id text)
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
  -- Hard gate: only members who share ≥1 organization with the caller.
  join overlap           ov on ov.profile_id = m.profile_id
  left join vouch_signal   vs on vs.profile_id = m.profile_id
  left join shared_vattams sv on sv.profile_id = m.profile_id
  order by shared_count desc,
           cardinality(coalesce(sv.shared_vattam_names, '{}')) desc,
           shared_vouches desc,
           p.display_name;
$$;

grant execute on function public.vattam_people(uuid, text) to authenticated;

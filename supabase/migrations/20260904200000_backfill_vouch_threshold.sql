-- Backfill: promote affiliations that already meet the (lowered) vouch threshold.
--
-- VOUCHES_FOR_T1 was lowered 2 -> 1 (single-root alpha network — see
-- src/lib/constants.ts and the decisions log). Promotion only runs on a NEW
-- vouch (in the vouchForAffiliation action), so affiliations vouched BEFORE the
-- lowering stayed T0 despite now qualifying. This reconciles them.
--
-- Idempotent and threshold-agnostic: promotes any T0 affiliation with >= 1
-- counted (anchored) vouch, and grants can_vouch to those profiles (inheritance
-- — their T1 came via anchored vouches, so it's root-traceable). If N is raised
-- again later, re-running this is harmless (it only ever promotes what already
-- qualifies at >= 1, which is a subset; adjust the HAVING if a higher floor is
-- wanted). Data-only, no schema change.

with qualifying as (
  select a.id as affiliation_id, a.profile_id
  from public.affiliations a
  join public.vouches v on v.subject_affiliation_id = a.id and v.counts = true
  where a.verification_tier = 'T0'
  group by a.id, a.profile_id
  having count(*) >= 1
)
update public.affiliations a
set verification_tier = 'T1'
from qualifying q
where a.id = q.affiliation_id;

-- Grant can_vouch to anyone who now holds a T1 affiliation via anchored vouches.
update public.profiles p
set can_vouch = true
where p.can_vouch = false
  and exists (
    select 1 from public.affiliations a
    join public.vouches v on v.subject_affiliation_id = a.id and v.counts = true
    where a.profile_id = p.id and a.verification_tier = 'T1'
  );

-- Affiliation trust: the data-model foundation for "grade, don't gate".
-- See docs/affiliation-trust-plan.md and the ARCHITECTURE decisions-log entry
-- "Affiliation trust: grade, don't gate".
--
-- An affiliation is self-asserted free text today, so it counterfeits trust.
-- This migration adds the machinery to *grade* a claim's confidence without
-- gating entry: a per-affiliation tier (T0 self-claimed -> T1 community-
-- verified), a hidden per-profile `can_vouch` capability that anchors the
-- web-of-trust to admin-seeded roots, and a `vouches` edge table.
--
-- This migration is data-model only: everything defaults so nothing changes
-- behaviourally (every existing affiliation is T0, no profile can_vouch yet).
-- The vouch action, admin seeding, UX, and the Kalam gate land in later slices.

-- verification_tier: the claim's visible trust level. T0 = self-claimed
-- (default, today's behaviour); T1 = community-verified (N anchored vouches,
-- or admin-seeded). Only two tiers by design — the would-be third collapsed
-- into can_vouch below.
alter table public.affiliations
  add column verification_tier text not null default 'T0'
    constraint affiliations_verification_tier_valid
      check (verification_tier in ('T0', 'T1'));

comment on column public.affiliations.verification_tier is
  'Trust level of this affiliation claim: T0 self-claimed (default) or T1 '
  'community-verified. Gates Kalam posting and weights discovery ranking.';

-- can_vouch: the HIDDEN capability (never shown to the user). A member''s vouch
-- only *counts* toward another''s promotion if the voucher can_vouch — this is
-- the anchor that keeps trust traceable to an admin-seeded root (sybil defence,
-- plan section 3.3). Admin-seeded roots get it at seeding; organically-verified
-- members inherit it when their own T1 came via anchored vouches (plan 4.2).
alter table public.profiles
  add column can_vouch boolean not null default false;

comment on column public.profiles.can_vouch is
  'HIDDEN capability, never surfaced in UI: whether this member''s vouch counts '
  'toward promoting an affiliation to T1. Anchors the web-of-trust to admin '
  'roots. See docs/affiliation-trust-plan.md section 3.1 / 3.3 / 4.2.';

-- vouches: one row per (voucher, subject affiliation). `counts` is frozen at
-- insert time from the voucher''s can_vouch — an unanchored tap is recorded
-- (so the UX is identical for everyone) but does not count toward promotion.
create table public.vouches (
  id                     uuid primary key default gen_random_uuid(),
  voucher_id             text not null references public.profiles (id) on delete cascade,
  subject_affiliation_id uuid not null references public.affiliations (id) on delete cascade,
  organization_id        uuid not null references public.organizations (id) on delete cascade,
  counts                 boolean not null default false,
  created_at             timestamptz not null default now(),

  -- One vouch per voucher per affiliation claim (idempotent; re-tapping is a no-op).
  constraint vouches_unique_voucher_subject unique (voucher_id, subject_affiliation_id)
);

comment on table public.vouches is
  'A member vouching that an affiliation claim is real. `counts` reflects the '
  'voucher''s can_vouch at insert time (anchored vouches count toward T1 '
  'promotion; unanchored ones are recorded but ignored). See '
  'docs/affiliation-trust-plan.md.';

-- Promotion counts anchored vouches per affiliation; the reciprocal lookup
-- ("has this voucher already vouched?") drives idempotency.
create index vouches_subject_idx on public.vouches (subject_affiliation_id);
create index vouches_voucher_idx on public.vouches (voucher_id);

-- RLS: world-readable (vouch counts weight public discovery ranking and the
-- "confirmed by N people" badge), but no direct client writes — all writes go
-- through the service role in the vouch server action (CLAUDE.md section 3).
alter table public.vouches enable row level security;

create policy "Vouches are viewable by everyone"
  on public.vouches for select
  using (true);

-- No anon/authenticated grants: this table is written only server-side via the
-- service role, which bypasses RLS and grants. Belt-and-suspenders per the
-- Prisma-RLS-gap learning (CLAUDE.md section 3).
revoke all on public.vouches from anon, authenticated;

-- Age verification: store date_of_birth and when it was verified.
-- Self-declared (Tier 1+2): user provides birth year at sign-up/onboarding.
-- Users under 18 are blocked from accessing the app.

alter table public.profiles
  add column date_of_birth     date,
  add column age_verified_at   timestamptz;

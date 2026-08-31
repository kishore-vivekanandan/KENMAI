-- First-run onboarding: track whether the user has seen the welcome step.
-- Nullable timestamp; set when they add their first affiliation OR tap
-- "I'll do this later". Once set, the welcome step is never shown again (the
-- persistent feed checklist takes over the gentle nudging).

alter table public.profiles
  add column onboarded_at timestamptz;

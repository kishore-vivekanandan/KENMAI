-- Online presence: an approximate activity status (online / away / offline)
-- shown to other members. Derived at read time from a single overwritten
-- last_active_at — we deliberately keep NO activity history (privacy by design,
-- mirroring the age_verified_at "store only what you need" decision). The status
-- is ordinary personal data, not GDPR special-category; the one timestamp lives
-- on profiles and is already covered by cascade-delete and the data export.
--
-- presence_enabled is reciprocal (WhatsApp-style): when a user turns it off they
-- appear offline to everyone AND stop seeing anyone else's status. The rule is
-- enforced only at display (see src/lib/presence.ts); last_active_at is written
-- regardless, so re-enabling is instant. Default on (feature visible by default).

alter table public.profiles
  add column last_active_at   timestamptz,
  add column presence_enabled boolean not null default true;

-- Remove date_of_birth — no longer collected.
-- We use age_verified_at (timestamp of the 18+ checkbox confirmation) only.
alter table public.profiles drop column if exists date_of_birth;

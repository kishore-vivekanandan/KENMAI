-- Add want_to_learn free-text field to vattam_members.
-- here_to_learn remains as a derived boolean (set true when want_to_learn is non-empty).
alter table public.vattam_members
  add column want_to_learn text not null default '';

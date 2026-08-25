-- Add here_to_learn boolean to vattam_members
alter table public.vattam_members
  add column here_to_learn boolean not null default false;

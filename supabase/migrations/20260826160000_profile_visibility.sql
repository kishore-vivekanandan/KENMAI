-- Profile visibility: controls whether bio, skills, and Vattams are visible
-- to non-connections. Affiliations are always public (needed for discovery).
-- Default: 'public' (current behaviour unchanged).

alter table public.profiles
  add column profile_visibility text not null default 'public'
    check (profile_visibility in ('public', 'connections_only'));

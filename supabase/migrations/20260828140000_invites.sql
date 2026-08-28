-- Invite gate: DB-backed allowlist replacing the KAENMAI_INVITE_EMAILS env var.
--
-- Semantics (match the previous env-based behaviour):
--   - invites table EMPTY     → open access (everyone allowed)
--   - invites table NON-EMPTY → only listed emails (case-insensitive) allowed
--
-- Managed from the admin dashboard (/admin). Emails are stored normalized
-- (trimmed + lowercased) by the app; the unique index guards duplicates.

create table public.invites (
  id         uuid        primary key default gen_random_uuid(),
  email      text        not null,
  added_by   text        references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- The app always writes trimmed+lowercased email, so a plain unique index is
-- sufficient and lets PostgREST upsert target onConflict:"email".
create unique index invites_email_unique on public.invites (email);

-- Service-role only: RLS enabled with NO policies. The gate is read exclusively
-- through the service-role client (bypasses RLS); anon/authenticated get zero
-- rows. Same convention as push_subscriptions / app_config.
alter table public.invites enable row level security;

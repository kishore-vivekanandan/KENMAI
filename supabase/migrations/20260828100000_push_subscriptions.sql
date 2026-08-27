-- Web Push subscriptions (PWA notifications).
--
-- One row per device per user: a user with a phone and a laptop has two rows.
-- Populated server-side via POST /api/push/subscribe after the browser grants
-- notification permission and creates a PushSubscription. Read server-side by
-- the push dispatcher when sending a notification.
--
-- Identity columns are `text` to match profiles.id / authjs_users.id, per the
-- codebase-wide convention (Auth.js UUIDs stored as text).

create table public.push_subscriptions (
  id         uuid        primary key default gen_random_uuid(),
  profile_id text        not null references public.profiles(id) on delete cascade,
  endpoint   text        not null unique,
  p256dh     text        not null,
  auth       text        not null,
  user_agent text,
  created_at timestamptz not null default now()
);

comment on table public.push_subscriptions is
  'Web Push subscription per user device. Written/read server-side only via '
  'the service role; RLS denies all direct access as a safety net.';

-- Dispatcher looks up all of a recipient's devices by profile_id.
create index push_subscriptions_profile_id_idx
  on public.push_subscriptions(profile_id);

-- ── Row Level Security ──────────────────────────────────────────────────────
-- All access is server-side via the service role (which bypasses RLS). No
-- policies are created, so RLS denies every request from the anon/authenticated
-- roles by default — subscription endpoints and keys are never client-readable.
alter table public.push_subscriptions enable row level security;

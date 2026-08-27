-- Enable pg_net and dispatch a Web Push send when a notification is created.
--
-- Design (Option C from docs/pwa-push-plan.md): a single AFTER INSERT trigger
-- on `notifications` is the one place where all seven notification types
-- converge (six are created by existing DB triggers, one — post_mention — by a
-- server action). Instead of duplicating recipient logic into seven code paths,
-- this trigger fires once per notification and asks the Next.js app to send the
-- push via web-push. The seven existing notification-creation paths are UNTOUCHED.
--
-- pg_net makes the HTTP call asynchronously (fire-and-forget): it queues the
-- request and returns immediately, so a push-dispatch failure can never slow
-- down or roll back the INSERT that triggered it. This is the key "don't break
-- what works" property.
--
-- Config (dispatch URL + shared secret) lives in a settings table seeded
-- out-of-band, NOT in this migration — no secret is committed to git. If the
-- config rows are absent, the trigger no-ops and nothing breaks.

-- pg_net is a Supabase-managed extension (same mechanism as pg_cron, already
-- enabled in 20260826110000_account_deletion_cron.sql). Available on all tiers.
create extension if not exists pg_net with schema extensions;

-- ── Config table for the dispatcher ─────────────────────────────────────────
-- Two keys expected: 'push_dispatch_url' and 'push_dispatch_secret'.
-- Seeded manually (see docs/pwa-push-plan.md) so the secret is never in git.
create table if not exists public.app_config (
  key   text primary key,
  value text not null
);

comment on table public.app_config is
  'Server-side runtime config (e.g. push dispatch URL + secret). Seeded '
  'out-of-band. Service-role only; RLS denies all direct access.';

alter table public.app_config enable row level security;
-- No policies: only the service role (and SECURITY DEFINER functions) can read it.

-- ── Trigger function ─────────────────────────────────────────────────────────
create or replace function public.dispatch_push_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url    text;
  v_secret text;
begin
  select value into v_url    from public.app_config where key = 'push_dispatch_url';
  select value into v_secret from public.app_config where key = 'push_dispatch_secret';

  -- No config yet → do nothing. Push is simply inactive; the INSERT succeeds.
  if v_url is null or v_secret is null then
    return new;
  end if;

  -- Fire-and-forget POST. We pass only the notification id; the route loads the
  -- full row + recipient's subscriptions server-side. The shared secret guards
  -- the endpoint against unauthenticated callers.
  perform net.http_post(
    url     := v_url,
    headers := jsonb_build_object(
      'Content-Type',        'application/json',
      'x-push-dispatch-secret', v_secret
    ),
    body    := jsonb_build_object('notification_id', new.id)
  );

  return new;
end;
$$;

create trigger notifications_dispatch_push
  after insert on public.notifications
  for each row execute procedure public.dispatch_push_notification();

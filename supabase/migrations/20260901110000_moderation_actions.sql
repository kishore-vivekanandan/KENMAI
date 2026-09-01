-- Moderation audit log: one append-only row per moderator action, so /admin can
-- show who did what and when (report status changes, content removals, user
-- suspensions, invite management). Read only by /admin via the service role.
--
-- Keying: content-action rows carry target_type+target_id so a per-report
-- history trail can surface, e.g., a post_removed event under any report about
-- that post. report_id is set when the action originated from a report row.

create table public.moderation_actions (
  id          uuid        primary key default gen_random_uuid(),
  actor_id    text        references public.profiles(id) on delete set null,
  action      text        not null check (action in (
                'report_reviewed', 'report_actioned', 'report_dismissed',
                'post_removed', 'comment_removed',
                'user_suspended', 'user_unsuspended',
                'invite_added', 'invite_removed')),
  target_type text        not null check (target_type in ('post', 'comment', 'user', 'report', 'invite')),
  target_id   text        not null,
  report_id   uuid        references public.reports(id) on delete set null,
  detail      text,
  created_at  timestamptz not null default now()
);

-- The two per-report-expander lookup paths: by report_id, and by target.
create index moderation_actions_report_idx
  on public.moderation_actions (report_id);
create index moderation_actions_target_idx
  on public.moderation_actions (target_type, target_id, created_at desc);

-- Service-role only: RLS enabled, NO policies (same convention as invites,
-- app_config, push_subscriptions). Written/read server-side via the service role.
alter table public.moderation_actions enable row level security;

-- Allow re-reporting a repeat offender once the prior report is resolved.
--
-- The old unique index (reporter_id, target_id) meant one report per reporter
-- per target FOREVER — so after a report was dismissed/actioned and the user
-- reoffended, the same reporter couldn't file again and nothing new surfaced on
-- /admin. Scope the uniqueness to OPEN reports only: a reporter still can't
-- pile on while a report is pending (submitReport keeps returning
-- 'already_reported'), but a resolved report no longer blocks a fresh one.
-- Each report stays its own row, preserving the full complaint history.

drop index if exists public.reports_unique_reporter_target;

create unique index reports_unique_open_reporter_target
  on public.reports (reporter_id, target_id)
  where status = 'pending';

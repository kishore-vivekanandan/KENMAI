-- Schedule the daily deletion cleanup job via pg_cron.
-- This runs after pg_cron extension is enabled in the previous migration.

select cron.schedule(
  'process-account-deletions',
  '0 3 * * *',
  $$ select public.process_scheduled_deletions(); $$
);

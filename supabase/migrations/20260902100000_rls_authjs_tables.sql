-- Enable RLS + revoke anon/authenticated grants on Auth.js tables (2 Sep 2026)
-- These tables are Prisma/@auth-adapter managed and live outside the Supabase
-- migration history, so they never received the RLS treatment every app table
-- got in 20260826150000_rls_audit_fixes.sql. RLS was off AND anon held full
-- CRUD -> readable via PostgREST with the public anon key (account-takeover risk).
--
-- The app only ever touches these tables via the service role / Prisma superuser,
-- both of which bypass RLS and grants, so this is a no-op for the running app.
-- No policies are created: with RLS on and no policy, anon/authenticated are
-- denied all rows; service_role bypasses RLS.

alter table public.authjs_users              enable row level security;
alter table public.authjs_accounts           enable row level security;
alter table public.authjs_sessions           enable row level security;
alter table public.authjs_verification_tokens enable row level security;

revoke all on public.authjs_users              from anon, authenticated;
revoke all on public.authjs_accounts           from anon, authenticated;
revoke all on public.authjs_sessions           from anon, authenticated;
revoke all on public.authjs_verification_tokens from anon, authenticated;

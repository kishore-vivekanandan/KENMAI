-- Lock recovery_requests to service-role-only access (§3 posture).
--
-- Correction to 20260915170000: that migration scoped the INSERT policy to
-- anon/authenticated, but verification revealed anon AND authenticated still held
-- full table GRANTs (SELECT/UPDATE/DELETE/TRUNCATE/…) inherited from Supabase's
-- legacy auto-expose default — the exact "loaded gun behind a safety" §3 warns
-- about: a future permissive policy would expose every request's proof_text and
-- emails via the public anon key.
--
-- The INSERT policy was also unnecessary: submitRecoveryRequest (src/app/auth/
-- actions.ts) writes via the SERVICE-ROLE client, which bypasses RLS entirely —
-- the same way appeals submission works (appeals has zero anon grants and zero
-- policies). So match that posture exactly: revoke every anon/authenticated
-- grant and drop the policy, leaving RLS enabled with NO policies. All access is
-- then service-role-only (admin server actions), deny-by-default for every other
-- role.

drop policy if exists "recovery_requests_insert_public" on public.recovery_requests;
drop policy if exists "Enable insert for all users" on public.recovery_requests;

revoke all on public.recovery_requests from anon, authenticated;

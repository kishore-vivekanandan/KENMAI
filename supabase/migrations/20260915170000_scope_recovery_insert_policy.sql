-- Scope the recovery_requests INSERT policy to explicit roles.
--
-- The original policy (20260911110931) used `WITH CHECK (true)` with no `TO`
-- clause, so it applied to `public` — every role, present and future. Recovery
-- requests are legitimately submitted while logged OUT (the user lost access to
-- their OAuth login), so the INSERT must stay reachable to anon; but the policy
-- should say so explicitly rather than implicitly cover every role. RLS stays
-- enabled and SELECT/UPDATE/DELETE remain service-role-only (no policies), so
-- only an admin server action (service key) can read or act on a request.
--
-- Rate-limiting (src/lib/rate-limit.ts, keyed on requested_email) and manual
-- admin review of proof_text remain the throttle against spam/enumeration.

drop policy if exists "Enable insert for all users" on public.recovery_requests;

create policy "recovery_requests_insert_public"
on public.recovery_requests
for insert
to anon, authenticated
with check (true);

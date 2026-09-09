# Authentication Architecture

This document describes the authentication and identity systems used in Kaenmai.

## Auth.js (NextAuth v5) for OAuth

Google and LinkedIn OAuth go through **Auth.js**, not Supabase Auth. This means:
- OAuth callbacks hit `kaenmai.vercel.app/api/auth/callback/google` — no Supabase domain in the browser.
- Sessions are stored in Supabase Postgres via **Prisma** (`@prisma/adapter-pg`) in 4 tables: `authjs_users`, `authjs_accounts`, `authjs_sessions`, `authjs_verification_tokens`.
- Account linking: same email across Google + LinkedIn links to one `authjs_users` row (one `profiles` row, no duplicates).
- Session is available server-side via `await auth()` from `src/auth.ts`.

## Email + Password Auth

Email/password signup, signin, and password reset still use **Supabase Auth** directly (via the anon key client-side). Email verification links point to `kaenmai.vercel.app/auth/callback` via custom email templates. Gmail SMTP (`kaenmai.admin@gmail.com`) handles delivery.

## Database Access Pattern

All server-side DB queries use the **Supabase service role key** (bypasses RLS). Access control is enforced at the application layer — every protected page calls `await auth()` and redirects to `/login` if no session. RLS policies remain in place as a safety net but are not the primary enforcement layer.

## Session Management

The app allows users to view all active sessions and revoke all sessions except the current one.
- **Discovery**: The `authjs_sessions` table is queried to list all active sessions for a user.
- **Revocation**: A server action deletes all sessions for the user where the `sessionToken` does not match the current requester's token.
- **UX**: Integrated into the Profile page under "Privacy & data".

| File | Role |
|------|------|
| `src/auth.ts` | Auth.js config — providers, session callback, profile creation |
| `src/app/api/auth/[...nextauth]/route.ts` | Auth.js route handler |
| `src/lib/supabase/server.ts` | Service-role Supabase client for server actions/pages |
| `src/lib/supabase/admin.ts` | Same as server.ts (used in auth.ts context) |
| `src/lib/supabase/client.ts` | Anon-key browser client (not used for data — kept for Supabase Auth email flow only) |
| `prisma/schema.prisma` | Auth.js session tables schema |
| `prisma.config.ts` | Prisma connection config (pgbouncer transaction mode) |

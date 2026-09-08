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

## Profile Auto-creation

When a user signs in via OAuth for the first time, the Auth.js `session` callback automatically creates a row in `public.profiles` (id = Auth.js user UUID). This ensures every authenticated user has a profile row before any page renders.

## Key Files

| File | Role |
|------|------|
| `src/auth.ts` | Auth.js config — providers, session callback, profile creation |
| `src/app/api/auth/[...nextauth]/route.ts` | Auth.js route handler |
| `src/lib/supabase/server.ts` | Service-role Supabase client for server actions/pages |
| `src/lib/supabase/admin.ts` | Same as server.ts (used in auth.ts context) |
| `src/lib/supabase/client.ts` | Anon-key browser client (not used for data — kept for Supabase Auth email flow only) |
| `prisma/schema.prisma` | Auth.js session tables schema |
| `prisma.config.ts` | Prisma connection config (pgbouncer transaction mode) |

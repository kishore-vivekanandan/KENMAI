# Learnings & Decisions Log

This document is a durable record of the challenges, technical trade-offs, and key decisions made during the development of Kaenmai.

---

## Infrastructure & Core Architecture

### Supabase direct browser calls blocked by corporate networks
**Problem:** Some corporate networks (Cisco Umbrella, Zscaler) intercept `*.supabase.co` TLS certificates, causing browser→Supabase calls to fail with cert errors.
**Decision:** Hard rule — zero browser→Supabase calls. All client-side fetching goes through Next.js API routes on the app's own domain. Supabase Realtime was replaced with polling.

### Replaced Supabase Realtime with polling
**Problem:** Realtime uses WebSocket connections directly to `*.supabase.co`, blocked by same corporate cert interception.
**Solution:** Notifications poll every 20s; messages poll every 5s while a conversation is open. These intervals are fine for a beta; real-time feel can be restored later with server-sent events through the app's own domain.

### Vertical slicing with components in feature subdirectories
**Decision:** To maintain the "feature module" pattern, components used exclusively by a feature should live in `src/features/<feature>/components/`. This prevents the global `src/components` from becoming cluttered and makes the feature truly self-contained and easier to move or delete.

### Module resolution and path strictness
**Problem:** During the implementation of the Admin Vattam management, an import error occurred because of an incorrect relative path (`../vattamActions` instead of `./vattamActions`).
**Lesson:** Next.js and Turbopack are strict about module resolution. When organizing features into nested subdirectories (like `src/features/<feature>/components/`), always carefully verify the relative path of imports for sibling files or files in the feature's root directory.

### Server Actions and Client Component data refresh
**Decision:** To keep the implementation simple for the Admin UI, `window.location.reload()` was used after successful `create` or `update` operations in a Server Action. While a more elegant solution would be using `useOptimistic` or manual client-side state updates, a page reload ensures the authoritative data from the server is always reflected in the UI, especially when multiple users might be managing the same data.

---

## Data & Schema

### `type="month"` for affiliation date inputs
**Problem:** `type="date"` on iOS Safari renders completely blank when empty — no placeholder, no visual affordance. Users had no idea the field was a date picker.
**Solution:** `type="month"` renders a proper month/year picker on mobile. PostgreSQL's `date` column accepts `YYYY-MM` and coerces it to the first of the month.

### Follows and connections are independent social primitives
**Decision:** Disconnecting a connection does NOT remove follows. Both are deliberate, separate user actions. This means a user may still see a disconnected person's posts in their feed (because they still follow them). This is expected behaviour — if a user wants to stop seeing posts, they must explicitly unfollow from the Connections → Following section.
**Why this matters:** It matches how real social networks work (Twitter/X: unfollow ≠ unfriend). Users who disconnect may still want to follow each other's content.

### `auth.uid()` returns NULL when using the service role key
**Problem:** RPCs written with `auth.uid()` to identify the current user return `NULL` when called server-side via the service role key. The service role bypasses the JWT context that normally populates `auth.uid()`. This caused `vattam_people()` to return empty results for every caller — `profile_id <> NULL` is always false in Postgres, eliminating all rows.
**Diagnosis:** Running `select auth.uid()` via `supabase db query --linked` confirmed it returns `null`. The existing `people_with_shared_affiliations` RPC had the same design but was never caught because it was rewritten early in development to accept `p_user_id text`.
**Rule:** Never use `auth.uid()` inside RPCs called from server-side code. Always accept an explicit `p_user_id text` parameter and pass `session.user.id` from the TypeScript caller. The existing RPC table in this doc reflects this — all RPCs take `p_user_id`.
**Fix:** Migration `20260823130000_fix_vattam_people_user_id.sql` — dropped the old `vattam_people(uuid)` signature, replaced with `vattam_people(uuid, text)`.

### RLS policy `with check` does not auto-cast `uuid = text`
**Problem:** Postgres implicitly casts `uuid` to `text` in `WHERE` clauses and joins, but **not** in RLS policy `with check` or `using` expressions. `(select auth.uid()) = profile_id` where `profile_id` is `text` throws `operator does not exist: uuid = text` in a policy but works fine in a query.
**Fix:** Explicit cast in all RLS policies: `(select auth.uid())::text = profile_id`. The existing pre-Vattam migrations used this pattern implicitly (it worked because older tables' `profile_id` columns were also `uuid` at migration-write time). As of the Vattam migration, `profiles.id` is `text`, so all new FK columns referencing it must be `text` and all RLS policies must use `::text`.
**Rule:** When writing RLS policies for tables where the FK target is `text`, always cast `auth.uid()::text` explicitly. Do not assume Postgres will coerce across the boundary.

### `create or replace function` fails when return type changes
**Problem:** Postgres does not allow `CREATE OR REPLACE FUNCTION` when the return type changes (new columns added to a `RETURNS TABLE`). It throws `cannot change return type of existing function`.
**Fix:** Use `DROP FUNCTION IF EXISTS` followed by `CREATE FUNCTION` in the same migration. This is safe as long as no other DB objects depend on the function signature (views, other functions calling it). All RPCs in this codebase are called only from TypeScript — no DB-level dependents — so dropping and recreating is always safe.
**Pattern used:** migrations `20260823150000` and `20260823160000` (feed RPC updates).

---

## Auth & Identity

### Session Revocation: "Log out of all other devices"
**Problem:** Users need a way to secure their account if a device is lost or stolen by revoking all other active sessions.
**Decision:** Implement a "Log out of all other devices" action in the Profile page.
**Technical Implementation:**
1. **Database**: Use a `.delete().neq("sessionToken", currentToken)` query on `authjs_sessions` to target all sessions *except* the current one.
2. **Session Identification**: When using `strategy: "database"`, the Auth.js `session` callback does not provide the `token` object (it's `undefined`). To identify the current session, the token must be read directly from the browser cookies (`authjs.session-token` or `__Secure-authjs.session-token`).
3. **UX Flow**: The action stays on the Profile page and provides immediate feedback via a success message and a page refresh, rather than redirecting to a separate logout page.
**Lesson:** Don't trust the session object for the session token when using the database strategy; the cookie is the only authoritative source for the current session's identifier.

### `src/lib/auth-session.ts` — shared session creation utility
Email sign-in and email verification callback both need to create an Auth.js session after Supabase validates the credential. Extracted into `createAuthSession(email)`:
1. Finds or creates `authjs_users` row by email
2. Auto-follows admin if not already following
3. Inserts into `authjs_sessions` (30-day expiry)
4. Sets `__Secure-authjs.session-token` (prod) or `authjs.session-token` (dev) cookie
Used by: `src/app/auth/actions.ts` (`signInWithEmail`) and `src/app/auth/callback/route.ts`.

### `allowDangerousEmailAccountLinking` can silently merge unrelated accounts
**Problem:** Auth.js's `allowDangerousEmailAccountLinking: true` merges any incoming OAuth account into an existing `authjs_users` row that shares the same email — or, critically, if a stale `authjs_accounts` row exists with the same `providerAccountId`, Auth.js trusts that link without verifying email. During alpha testing, `kaenmai.admin@gmail.com`'s Google `providerAccountId` was associated with Kishore's `authjs_users` row from early testing. Every subsequent login from that Google account resolved to Kishore's session.
**Why `allowDangerousEmailAccountLinking` is still needed:** Same person using Google AND LinkedIn should land on one profile, not two isolated ones. The flag enables this.
**Fix:** Keep `allowDangerousEmailAccountLinking: true` but add a strict check in the `signIn` callback: when an incoming `providerAccountId` is already linked to an existing user, verify that user's email exactly matches the incoming email. Block if they differ. See `src/auth.ts` `signIn` callback.
**DB fix:** Manually delete the wrongly-linked `authjs_accounts` row via `supabase db query --linked`. Always verify `authjs_accounts` rows after any testing with multiple accounts on the same device.

### Auth.js v5 beta.32 + database strategy: Credentials provider does not persist sessions
**Problem:** With `strategy: "database"`, the Credentials provider's `authorize()` function runs correctly and returns a user object — but Auth.js never calls `adapter.createSession()`. The session is not written to `authjs_sessions` and no cookie is set. The user gets redirected to `/feed`, `auth()` finds no session token, and redirects back to `/login`.
**Root cause:** Known limitation of Auth.js v5 beta — Credentials + database sessions is not fully implemented in beta.32.
**Solution:** Bypass the Credentials provider entirely. In `signInWithEmail` (server action):
1. Validate the password via `supabase.auth.signInWithPassword()` — Supabase owns the password hashes
2. Look up (or create) the `authjs_users` row by email using the service role client
3. Insert a row directly into `authjs_sessions` (30-day expiry)
4. Set the session cookie manually via `next/headers cookies()`
5. Redirect to `/feed`
This replicates exactly what Auth.js does for OAuth internally. See `src/app/auth/actions.ts` `signInWithEmail`.

### Auth.js session cookie has different names in dev vs production
**Problem:** Auth.js uses `authjs.session-token` in development but `__Secure-authjs.session-token` in production (HTTPS). The `__Secure-` prefix is required by the browser spec for cookies transmitted only over HTTPS. Setting the wrong cookie name means `auth()` finds nothing and returns `null`, even though the session exists in the DB.
**Symptom:** Email sign-in appeared to work (session created in DB, cookie set) but every page still redirected to `/login`.
**Rule:** When manually setting the Auth.js session cookie, always use:
```ts
const cookieName = process.env.NODE_ENV === "production"
  ? "__Secure-authjs.session-token"
  : "authjs.session-token";
```

### Two separate identity systems: Supabase Auth vs Auth.js
**Architecture:** This app runs two parallel auth systems:
- **Auth.js** (`authjs_users`, `authjs_sessions`): used for OAuth (Google, LinkedIn) and now email/password. All protected pages call `auth()` from Auth.js. `session.user.id` is the `authjs_users.id`.
- **Supabase Auth** (`auth.users`): used only as a password store for email users. After successful password validation, we create an `authjs_sessions` row manually.
**Implication:** `profiles.id` matches `authjs_users.id`, NOT `auth.users.id`. These are different UUIDs for the same person. Never use the Supabase Auth user ID (`auth.users.id`) as a profile key — only use the Auth.js ID.
**Why two systems exist:** OAuth was added first via Auth.js. Email/password was added later via Supabase Auth (for the verification email flow). The unification approach above keeps Supabase Auth as the password validator while Auth.js manages all sessions.

---

## UI & User Experience

### Search input on mobile (navbar overlay)
**Problem:** Fixed-width search input in a 52px navbar leaves very little space on 375px screens.
**Solution:** Search icon expands to a full-width overlay covering the entire navbar (absolute positioned, `z-index: 20`), with a ✕ close button. `k-search-wrap` is set to `position: static` on mobile so the absolute form anchors to `k-navbar-inner`, not the 34px wrap element.

### `useSearchParams()` requires Suspense boundary for static prerender
**Problem:** Next.js App Router statically prerenders pages at build time. Any page using `useSearchParams()` can't be prerendered because search params are only available at request time. Without a Suspense boundary, Next.js fails the build with a prerender error.
**Fix:** Wrap the component using `useSearchParams()` in a `<Suspense>` boundary. The default export is a thin shell; the actual component is `PageInner`:
```tsx
export default function Page() {
  return <Suspense><PageInner /></Suspense>;
}
function PageInner() {
  const searchParams = useSearchParams();
  // ...
}
```
Applied to `src/app/login/page.tsx`.

### Collecting DOB for age verification is unnecessary and adds GDPR burden
**Problem:** Storing date of birth creates a sensitive personal data obligation under GDPR — it must be listed in the Privacy Policy, included in data exports, and deleted on account removal. For a platform where age is self-declared anyway (no third-party verification), DOB gives no additional security over a checkbox.
**Decision:** Replaced the DOB date-picker with a single checkbox: "I confirm I am 18 or older." Only `age_verified_at timestamptz` is stored — the timestamp of the confirmation. No personal data, same legal standing (self-declaration), less friction at onboarding.
**Rule:** Only collect personal data you have a specific, current use for. If the only purpose is "verify they're 18", a checkbox achieves the same legal outcome without storing sensitive data.

### `proxy.ts` vs `middleware.ts` — Next.js only accepts one
**Problem:** Added `src/middleware.ts` to redirect `deletion_pending` users, but the repo already had `src/proxy.ts` (a Vercel-specific middleware convention). Next.js treats both as middleware entry points and throws a build error when both exist.
**Constraint:** Edge Runtime (middleware) cannot use Supabase or Prisma — no database access available. This rules out middleware-based auth guards entirely.
**Fix:** Deleted `middleware.ts`. Implemented deletion/age/block guards as plain async functions (`guardDeletionPending`, `guardAgeVerification`) called in each protected server component after `auth()`. Same effect, no Edge Runtime constraints.

---

## RLS & Security

### Admin guard for recovery server actions
**Problem:** The `updateRecoveryStatus` and `mergeAccounts` server actions lacked an internal admin check. While the `/admin` layout prevents unauthorized users from seeing the dashboard, a direct POST request to the action ID could allow anyone to approve or merge arbitrary accounts.
**Decision:** Implement a strict admin guard in all recovery actions. Use an `isAdmin(userId)` helper that compares the `session.user.id` from `auth()` against `process.env.KAENMAI_ADMIN_PROFILE_ID`. If the check fails, return `{ error: "Unauthorized" }`.
**Rule:** Never rely on layout-level guards for security. Every server action that performs privileged operations must independently verify the caller's identity and role.

### RLS policy: `WITH CHECK` is invalid on DELETE policies
**Problem:** Several `DELETE` policies were written with `WITH CHECK` instead of `USING`. `WITH CHECK` is only valid on `INSERT` and `UPDATE`. On `DELETE`, PostgreSQL silently ignores it in some versions or errors in others — meaning the policy was either unenforced or broken.
**Fix:** All DELETE policies rewritten to use `USING` exclusively. Verified during the RLS audit.

### RLS privilege escalation: requester could self-accept connection requests
**Problem:** The `connection_requests` table had an UPDATE policy for `requester_id`: `USING/CHECK auth.uid()::text = requester_id`. This allowed the requester to update the `status` column to `'accepted'` without the addressee ever responding — manufacturing accepted connections.
**Fix:** Removed the requester UPDATE policy entirely. Requesters can only `DELETE` (cancel) their own outgoing requests. Only the addressee can UPDATE status (accept/decline).
**Rule:** On tables with multi-party state machines (pending → accepted), only the party who should change state should have the UPDATE policy. Never give the initiating party UPDATE access unless you explicitly restrict which columns they can change.

### Web Push doesn't break the no-browser→Supabase rule
**Concern:** would push notifications force browser calls to `supabase.co` (blocked by corporate DNS filters)? **No.** The browser's push subscription talks to the *browser's own* push service (`fcm.googleapis.com` / `web.push.apple.com`) — Google/Apple domains, never `supabase.co`. The only new browser→server call is `POST /api/push/subscribe`, on the app's own domain. All sending is server-side (Vercel/Postgres → push service → Supabase reads).

### Send push from a `notifications` trigger, not from each action (Option C)
**Problem:** six of the seven notification types are created by DB triggers, only `post_mention` in TypeScript. Sending push from each originating server action would duplicate recipient logic in ~7 places and drift from the triggers.
**Decision:** one `AFTER INSERT ON notifications` trigger (the single convergence point) calls `/api/push/dispatch` via `pg_net`. Sending stays in Next.js + `web-push`; recipient logic is never duplicated (the dispatcher reads the already-correct row). This also touches **none** of the seven working notification paths — push is purely additive.
**`pg_net`** is a Supabase-managed extension available on all tiers (same enable mechanism as the already-used `pg_cron`); its HTTP calls are async, so a dispatch failure never slows or rolls back the triggering action.

### Notification `entity_id` is not always a post id — resolve before linking
**Problem:** `post_comment` notifications store the **comment** id in `entity_id` (not the post id), so `/feed/{entity_id}` 404'd. Reactions and top-level mentions store the post id. This affected the push link, the in-app bell link, and badge-clearing — all built `/feed/{entity_id}` blindly.
**Fix:** `resolvePostId(entity_id, entity_type)` — when `entity_type = 'comment'`, look up the comment's `post_id`. Used by the dispatch route, `getNotifications` (resolves an `href` per row server-side), and `mark_post_notifications_read` (matches comment rows via the comments→post join).
**Rule:** never assume `notifications.entity_id` is a post id — resolve by `entity_type`.

### The app-icon badge must track the true unread count, not be set-once
**Problem:** the push handler *set* the badge but nothing cleared it; and clearing on tap to zero would be wrong if other items are unread.
**Fix:** the badge always syncs to the authoritative `/api/notifications/count` total (bell + messages) — on app mount, every poll, and after read actions. The SW clears on tap; the app re-syncs on load. Opening a post/conversation marks *those* notifications read so the count (and badge) drops precisely. iOS on-device confirmed; Android launcher badges are OEM-dependent.

### iOS doubles the app name if the push `title` is also the app name
**Problem:** an installed iOS PWA shows the app name (\"Kaenmai\") in the notification header **and** the payload `title` as the bold first line — so `title: \"Kaenmai\"` printed \"Kaenmai / from Kaenmai / <message>\".
**Fix:** put the actual action in `title` (e.g. \"X commented on your post\"), leave `body` empty. iOS then shows the app name once (header) and the action once (title).

### Integration testing pattern for Supabase Fluent API
**Problem:** Simple mocks for the Supabase client break when methods are chained (e.g., `.from().select().eq().gte()`). Each method in the chain must return an object that contains the next method, leading to verbose and fragile mock setups.
**Solution:** Implement a "thenable-self" mock. The mock object (`self`) has methods that always return `self`, and it implements a `.then()` method that resolves to a configurable value (`resolveWith`).
**Learning:** This pattern allows for testing complex chains of any depth. For terminal methods that must return different values (like `.single()` or `.rpc()`), use separate `vi.fn()` mocks that are called by the `self` object. This is the canonical way to test server actions and API routes in this project.

### Service worker must cache nothing unless you version it
**Decision:** the PWA service worker has no `fetch` handler and caches nothing. It exists only for installability (iOS requirement) and to host push handlers. An unversioned cache is the classic way a service worker serves stale pages and appears to \"break\" a live site — avoided entirely by caching nothing.

### Advice disclaimer for topic circles — Terms + fine print, not marketing copy
**Problem:** most Vattams are harmless hobby/professional topics, but **Finance** and **Fitness** can attract member posts that stray toward regulated advice (investment solicitation under MiFID II / FCA / SEC-FINRA; medical/health advice). The risk is in the *content*, not the circle names — and Vattams are app-owner-seeded (users can't create them), so there is no naming-abuse surface.
**Rejected:** appending the caveat to `vattams.description`. That field renders in *two* places — the discovery card (marketing blurb) and the detail header — so a disclaimer there would pollute browse copy on every tile and read as cold/ominous, while banner-blindness means it wouldn't reliably reach the poster either. Worst of both.
**Decision (two layers):**
1. **Binding text in the ToS** (§3 acceptable use): member content — naming Finance and Fitness — is peer discussion, not professional financial/investment/legal/medical advice, and not a recommendation or solicitation. Users already accept the ToS; this is the load-bearing legal version, at zero UX cost.
2. **In-product surfacing** via a nullable `vattams.disclaimer` column, populated only for Finance and Fitness, rendered by `VattamDisclaimer` as small italic muted fine print on the Vattam **detail page only** (`/discovery/[slug]`) — never on the discovery card, never in the Kalam feed. So browse copy stays marketing and the note appears once a member is actually reading the circle.
**Deploy-order safety:** `VattamDisclaimer` self-guards on a truthy value, so the app is safe to ship before or after the migration — a missing/undefined column simply renders nothing. Migration `20260901100000_vattam_disclaimer.sql`.
**Update (4 Sep 2026):** the circles were renamed in the Vattam-list migration, so the disclaimers moved with the content risk — Fitness's medical caveat now sits on **Sports** (which absorbed Fitness) and Finance's investment caveat on **Entrepreneurship** (which absorbed Finance). The regulated-advice topics still exist inside those broader circles; the ToS §3 binding text is unchanged.

### Rate limiting by counting recent rows, not a new table (anti-spam)
**Problem:** nothing capped the *velocity* of content creation — a user or compromised account could flood posts, comments, messages, connection requests, or the moderation queue. (The 150-connection / 1,000-follow caps limit *totals*, not rate.) Roadmap Bucket 1, item #1.
**Decision — count the caller's own recent rows in a sliding window, in the server action:**
- **No `rate_limits` table.** Every target table already has `created_at` and is indexed on its owner column, so `checkRateLimit` (`src/lib/rate-limit.ts`) runs one head-only COUNT (`.select(\"id\", { count: \"exact\", head: true }).eq(owner, uid).gte(\"created_at\", since)`) — the same idiom as the `/admin` metrics. No new writes, no pruning, self-cleaning.
- **Enforced in the action, before the insert**, returning the existing `ActionResult` shape — mirroring the connection-count precheck already in `sendConnectionRequest`. Not a DB trigger: keeps per-action friendly messages and stays unit-testable with the Supabase mock.
- **Fails open.** If the COUNT query errors, the action proceeds. A rate meter must not turn an internal DB blip into user-visible \"can't post\" (error-handling rule: recover quietly internally); flooding needs many *successful* checks, so one leaked check is harmless.
- Limits live in `RATE_LIMITS` (`src/lib/constants.ts`), next to the network-limit constants. Scope (first pass): `createPost`, `addComment`, `sendMessage`, `sendConnectionRequest`, `submitReport`. Sliding window (not fixed bucket) → no reset-edge burst.
**No migration** — pure app-layer + tests. Ships independently of any pending schema change.

### Admin moderation: soft-delete for removal, hard-delete stays the author's
**Problem:** `/admin` could change a report's `status` but nothing let a moderator *act* on the content, and no action was recorded (who/when). Needed real capabilities + an audit trail (roadmap Bucket 1; DSA groundwork).
**Decisions:**
- **Soft-delete for admin removal** (`removed_at/removed_by/removed_reason` on `posts` and `comments`), distinct from the author's own `deletePost`/`deleteComment` which stay **hard delete** (GDPR erasure — a different concept, left untouched). Soft-delete keeps the row addressable for the audit trail and makes removal reversible (appeal groundwork).
- **Suspension = a third `account_status` value** (`'suspended'`). The feed/discovery/vattam RPCs already filter `account_status = 'active'`, so suspended authors drop out with no RPC change; `guardDeletionPending` gained a second branch → `/account-suspended`.
- **Read-path filtering is the regression risk.** Every path surfacing a post/comment must exclude `removed_at`: the `feed`/`vattam_feed`/`search_posts` RPCs (migration `20260901130000`) and the `getPost`/`getPublicPost`/`getComments` queries + their comment counts. Deliberately NOT filtered: `/admin` metrics (aggregate history) and the GDPR data export (the user's own authored content).
- **Audit log is fail-open** (`logModerationAction`): a logging failure never rolls back the moderation action. Each admin action logs last.
**Migration drift found & reconciled:** the live `search_posts` was `search_posts(p_user_id text, p_query text) SECURITY DEFINER` — hand-applied and never captured in a migration (the repo's migration defined the older `search_posts(p_query)` `auth.uid()` version). Migration `20260901130000` captures the true live definition, adds the `removed_at` filter, and adds the previously-missing `account_status = 'active'` filter.
**Live-DB changes:** three migrations (`20260901110000`–`130000`); the rest is app code.

### Vouch threshold lowered N=2 → N=1 for the single-root alpha (4 Sep 2026)
**Symptom:** the admin (a seeded root) vouched a member; the `affiliation_vouched` notification fired, but the member stayed T0 and remained Kalam-gated. **Not a bug — N=2 working as designed:** promotion needs 2 *counted* (anchored) vouches, but the alpha has effectively **one** root, so a second anchored voucher can't exist and the verification graph can never ignite (the sparse-network trap the plan's §3.2 flagged for era-overlap, here hitting the count itself).
**Decision:** lower `AFFILIATION_TRUST.VOUCHES_FOR_T1` to **1** for the alpha — at this scale the admin *is* the root, so one anchored vouch promoting is the right trade.
**Revisit and raise (≥2)** once multiple independent roots exist, to restore resistance against a single compromised root. Documented in `constants.ts` and the plan's open-questions.
**Backfill:** promotion only runs on a *new* vouch, so anyone vouched *before* the lowering stayed T0 despite now qualifying. Migration `20260904200000` promotes T0 affiliations that already have ≥1 counted vouch and grants those profiles `can_vouch` (idempotent, data-only).

### Notification badge sits next to the name, not at sentence end (4 Sep 2026)
The verified badge first rendered after the whole notification *label* (\"X sent you a message ✓\") because the actor name was baked into a single label string. Fixed by splitting `NOTIF_LABELS` into `NOTIF_SUFFIX` (the action text only) and rendering `<name><VerifiedBadge/> + suffix` as JSX, so the badge sits immediately after the name like every other surface.

### Verified badge — derived from a T1 affiliation, shown everywhere (4 Sep 2026)
A member gets a \"verified\" mark next to their name once they have ≥1 confirmed (**T1**) affiliation. **Derived live, never stored** — computed from `affiliations`, not the stale unused `profiles.is_verified` column (which would go stale the moment a member's last T1 is removed; that column is left untouched, a possible later drop).
**Two mechanisms, matched to each surface's data source** (there is no shared name-render component — every surface renders the name inline):
- **RPC-fed surfaces** (feed, Kalam, discovery, search, Vattam people): compute inline in SQL — `exists (select 1 from affiliations a where a.profile_id = pr.id and a.verification_tier = 'T1')` — appended as `author_is_verified` / `is_verified`. Migration `20260904190000` DROP+CREATEs the six RPCs (return-type change); bodies were copied **from the live `pg_get_functiondef`**, not the migration history, because several had drifted (e.g. `search_people` is `plpgsql` with the sort/org-filter signature and never got `shared_vouches`) — copying live avoids silently reverting drift.
- **Plain `.from()` surfaces** (single post, comments, profile, conversations, notifications, connections/following/requests): a batch helper `getVerifiedProfileIds(ids): Set<string>` (`src/features/affiliations/verified.ts`) — one query, **fail-soft** (empty Set on error, so a trust hiccup never breaks a page showing a name) — called once per surface, then `is_verified` stamped per person.
**The mark is a distinct Kaenmai teal shield-with-check** (`VerifiedBadge`, `src/features/affiliations/verified-badge.tsx`), deliberately NOT a clone of X's / Instagram's checkmark (trademarked). Pure presentation, no `@/auth` import (mirrors `trust-badge.tsx`), returns null when unverified so callers render it unconditionally.

### Affiliation trust — slice 8: Kalam T1 gate binds to intent-typed posts (4 Sep 2026)
Final slice. The plan says \"posting into a circle's Kalam requires T1\", but two model facts complicate the literal reading: (1) a Vattam is an interest circle with **no organization**, so \"T1 for this circle\" has nothing to bind to — the gate instead requires **≥1 T1 affiliation anywhere** (the author is community-verified *somewhere*, matching the real threat: a forged *identity*). (2) **Every** post is technically a Kalam post — all posts carry a mandatory `#`/`##` tag and `vattam_feed` includes them regardless of `intent` (intent only affects ranking) — so gating \"all Kalam posts\" would block all T0 posting, far broader than the §2.4 threat. So the gate binds to the **intent-typed** post (Ask/Offer/Share): the distinctive Kalam action that fires `kalam_match` notifications to affiliated strangers (the actual consent-free injection-with-notification vector). Plain tagged posts stay open to T0.
Enforced in `createPost` (a head-count of the author's `verification_tier='T1'` affiliations), behind `AFFILIATION_TRUST.KALAM_REQUIRES_T1` — a one-line off switch, **no migration**, so the gate can be lifted instantly if cold-start friction bites.
**Deploy caveat:** shipped ON while all live members are T0, so Ask/Offer/Share is frozen until roots are seeded (`/admin` → Verified roots — a seeded root is T1 directly, so the admin can post at once) and vouching propagates others to T1.

### Affiliation trust — slice 1: schema foundation applied (4 Sep 2026)
First build slice of the trust plan (`docs/affiliation-trust-plan.md`). Migration `20260904140000_affiliation_trust.sql`: `affiliations.verification_tier text default 'T0'` (CHECK T0/T1), `profiles.can_vouch boolean default false` (the hidden anchor capability), and a `vouches` table `(voucher_id text, subject_affiliation_id, organization_id, counts boolean, created_at)` unique on `(voucher_id, subject_affiliation_id)`. **Data-model only — every default means zero behaviour change** (all existing affiliations are T0, no profile can_vouch). `voucher_id` is `text` (identity columns are text since Auth.js); `vouches` is world-read + `revoke all from anon, authenticated` (§3), written only via the service role in the later vouch action. `AFFILIATION_TRUST.VOUCHES_FOR_T1 = 2` constant added next to the network limits. Applied + verified (columns present, RLS on, no anon grants).
**Tooling gotcha:** `supabase db query --linked --file` returns only the **last** statement's result set when a file contains multiple `select`s — the earlier ones run but their output is dropped. Run each verification `select` in its own file/invocation rather than batching them, or a passing check looks like it \"returned nothing\".

### Affiliation trust: grade, don't gate (design, not yet built)
**Problem (brainstormed 4 Sep 2026):** affiliations are the product's trust primitive but are **self-asserted, unverified free text**. A bad actor types \"SAP\", picks the same org row everyone else does, and is inside that cluster — listed in discovery, reading/posting that Vattam's Kalam, sending connection requests. The gate is \"did you *type* SAP,\" not \"can you prove it\": a **claim, not a credential.** A forged affiliation **counterfeits trust** (it doesn't steal data), so it is never *solved*, only made *uneconomical*.
**Threat-model findings:** (1) the most *dangerous* attacker (social engineer using \"fellow ex-SAP!\" to manufacture rapport) and the most *common* one (vanity/gray-zone claims — interviewed-at, took-a-MOOC) need **opposite** treatments — a barrier vs a soft signal — so a binary verified/not serves neither. (2) The **accept-gate is the load-bearing existing defense**: DMs and `@`-mentions already require an *accepted* connection, so a forger's active reach is throttled by others' judgment. The one consent-free write path into a circle — **Kalam posting** (+ its `kalam_match` notifications) — is the **top attack vector.**
**Hard constraints:** defunct/old affiliations can't be verified by any authority (no `@company.com`, no HR) — and those are the *headline* use case, so corporate-email verification can't be a universal gate; verification friction hits cold-start (the #1 product risk); identity (OAuth) ≠ affiliation.
**Decision — grade, don't gate.** Don't block entry; attach a **confidence tier** per affiliation and let *reach scale with confidence*. Everyone still gets in (cold-start preserved), but dangerous actions cost trust a forger lacks. **Two visible tiers, not three:** T0 \"self-claimed\" (default, read-only in Kalam) → T1 \"community-verified\" (N members who share the org **vouch**; unlocks **Kalam posting** + a \"✓ confirmed\" badge + discovery-ranking boost). The would-be third tier collapsed into a **hidden `can_vouch` capability** (not a badge) — it was conflating *claim-trust* with *vouching-authority*. **Member vouching is the only organic earn-path** — domain email (verifies the wrong population: current employees of still-existing orgs, opposite of the past/defunct headline case) and LinkedIn match (OAuth returns `openid email profile` only — no employment; partner APIs are gated/paid and still self-asserted) were both **rejected**. Clusters are **bootstrapped by admin-seeding** a few known-good roots (T1 + `can_vouch`); from there the web-of-trust grows peer-to-peer, carrying the defunct-institution cohort no institution can verify. **Same-org is enough to vouch — no time-period overlap** (era-overlap is self-defeating in a low-density network; may return later as a ranking weight, never a gate). It compounds into a self-policing cluster and is the **moat** (a web-of-trust over a shared past — hard for LinkedIn to replicate). **Ranking:** the badge is binary for humans, but the ranker reads the raw vouch count (continuous), so two display tiers lose no ranking gradient.
**Rejected:** document upload / hard signup verification — fails the defunct-institution headline case, is a GDPR liability (storing employment docs), and taxes cold-start worst.

### Single-post page reuses `PostMenu` for edit/delete (one editor, not two)
**What:** the post detail page (`/feed/[id]`) used a separate `EditPostButton` (a `✏️` icon opening an editor with a row of clickable Vattam chips) + `DeletePostButton`, while the feed card used `PostMenu` (the `···` dropdown whose edit mode is the TipTap editor with inline `#`/`##` autocomplete and the \"Type # to tag a Vattam or ## to tag a topic — required\" hint). Result: two divergent edit UIs, and the detail page's chip-based one predated `##topic` tagging so it couldn't tag topics at all. Fixed by rendering the same `PostMenu` on the detail page (it needs `myVattamIds`, so the page now also calls `getUserVattams`). `EditPostButton` and `DeletePostButton` had no other callers and were deleted (with `DeletePostButton`'s 4-test suite) in the same change.
**Why it laid out correctly:** `PostMenu`'s edit mode returns a full-width column as the component's entire output, and it sits as a sibling of the `flex:1` author-info div in a horizontal author row — identical structure on both surfaces, so the layout the feed already proved carries over unchanged.
**Delete must navigate, or the detail page 404s.** `deletePost` only `revalidatePath(\"/feed\")`s; it does not (and can't usefully) revalidate `/feed/[id]`. On the feed card, deleting and staying put is fine — the card just vanishes on the next render. On `/feed/[id]` the current route's post is now gone, so a re-render hits `notFound()` → a bare 404 (this was a latent bug even with the old `DeletePostButton`, which also never navigated — unifying on `PostMenu` just made delete easy to reach from the detail page and surfaced it). Fix: `PostMenu.handleDelete` does `router.push(\"/feed\")` on success. Graceful on both surfaces — a benign feed refresh from a card, a return-to-feed from the detail page. Regression test: `post-menu.test.tsx` asserts delete → `router.push(\"/feed\")`, and no navigation on error. That test stubs `@tiptap/react` (`useEditor`/`EditorContent`) and `@/features/reports/actions` — `PostMenu` pulls in `ReportModal → reports/actions → @/auth`, and live next-auth/TipTap don't load in jsdom (the same reason composers are tested at the integration layer, not render-tested).

### Profile Posts section — PostgREST embed relationship is named after the table, not the FK column (6 Sep 2026)
**What:** added a \"Posts\" section to `/people/[id]` (below Interests & Skills), showing an author's posts newest-first, **only when the viewer is a mutual accepted connection** (`isConnected && !isAnyBlock`). Backed by `getPostsByUser(authorId, viewerId)` in `posts/queries.ts`.
**The bug (feature shipped but showed nothing):** the first version embedded the Vattam tags as `post_vattams ( vattam (id, name, emoji, slug) )`. There is **no relationship named `vattam`** — the `post_vattams` FK column is `vattam_id` referencing `public.vattams`, so PostgREST names the embed after the **foreign table (`vattams`)**, not the singular `vattam` nor the FK column. An unknown relationship name makes PostgREST error on the *whole* `.select()`, so `if (error) throw error` fired and no posts ever rendered. Tests were green because the thenable-self mock never exercises real relationship resolution, and **no test covered the new function at all** (the real miss — new behavior shipped untested).
**Fix:** embed as `post_vattams ( vattams (id, name, emoji, slug) )` — matching the already-working `src/features/privacy/actions.ts` (`post_vattams(vattams(name, slug))`). To alias the key, prefix it: `vattam:vattams(*)` (as `vattam/queries.ts` does). Also populated real `comment_count`/`reaction_count`/`my_reaction` (the first version hardcoded them to 0, so the reaction bar was dead) by batching count queries over the post ids, mirroring `getPost`.
**Rule:** a PostgREST embedded select names the relationship after the **foreign table**, not the FK column or a singular guess. When embedding, copy the name from an existing working query for that table, or alias explicitly with `alias:table(...)`. And: every new query function gets a test — a passing suite with an untested new function proves nothing (see the testing rule).

### Generated DB types wired into the Supabase clients (6 Sep 2026)
**What:** `src/lib/database.types.ts` is generated from the live schema (`npm run gen:types` → `supabase gen types typescript --linked`) and the three Supabase clients (`server.ts`, `admin.ts`, `client.ts`) are typed with the `Database` generic. This is the structural fix for the profile-Posts bug class: a wrong embed relationship name or column now fails `tsc` at build time (Vercel runs `tsc`), instead of erroring only at runtime against live PostgREST — which the mocked test suite can never catch (the thenable-self mock doesn't resolve relationships).
**Blast radius was small:** fully typing the clients surfaced only 8 errors across 6 files, all narrow fixes — and **one was a real latent bug**: the GDPR data export (`privacy/actions.ts`) selected `created_at` from `authjs_users`, a column that doesn't exist (the Prisma `User` model has no `created_at`), so the select silently failed and `member_since` was **always null**. Now sourced from `profiles.created_at` (regression test in `privacy.actions.test.ts`). The types caught a bug that had shipped unnoticed — the payoff of typing beyond just the embed-name class.
**Freshness:** `npm run check:types-fresh` (`scripts/check-types-fresh.sh`) regenerates to a temp file and diffs the committed one; wired into the pre-push hook after `npm test`. Best-effort — self-skips when offline / no `.env.local` / no supabase CLI; CI can't run it (no DB creds, Supabase mocked). So: **after any migration, `npm run gen:types` and commit the result with the migration.**
**Rule:** the generated types are the enforced source of truth for schema *mechanics*; ARCHITECTURE + `docs/data-model.md` are for *meaning* and the FK/embed map. Type new query surfaces against the client (don't `as`-cast away the safety except at genuinely-dynamic edges like the one computed-key update payload).

### FeedSwitcher UX — segmented control pill
**What:** the `FeedSwitcher` on the `/feed` page was redesigned from two independent buttons to a single segmented control (a pill-shaped toggle) and repositioned below the `PostComposer`, aligned to the right.
**Why:** the previous design of two separate buttons was visually disjointed and didn't clearly signal they were part of the same selection group. A segmented control (pill) provides a more cohesive \"on/off\" or \"two-face\" UX that follows modern design patterns. Repositioning it below the composer puts the view-switching action closer to the primary feed-consumption area.

### Feed view switch has no loading feedback — dim the posts region in place (7 Sep 2026)
**Problem:** the Kaenmai / My Posts switcher navigates via `router.push('/feed?view=…')` — a **search-params-only change on the same route segment**. Next.js does NOT show the route's `loading.tsx` for that: the server component re-runs its queries silently and the old posts just sit there until the new ones replace them. No feedback, which reads as a dead UI (especially in standalone PWA mode, where there's no browser loading bar).
**Decision — `FeedPostsArea` wrapper, dimmed in place over placeholder skeletons:**
- A client component wraps **only the switcher row + posts region**; the `PostComposer` (and greeting, nav) stay outside, so they never flicker or dim. The posts render into it as RSC `children` (the server page keeps building the empty-state/cards — `PostCard` stays a server component, no post data is serialized into the client).
- On switch click the wrapper sets `pendingView` and immediately renders the posts region **dimmed (`opacity: 0.45`) + `inert`** — the old posts stay visible as context (product decision: dimmed/disabled beats empty placeholder skeleton cards; an in-place state change reads faster and preserves position). `inert` (React 19 boolean prop) handles pointer-events, focus, and a11y in one; `aria-busy` announces the wait.
- **Release signal:** the server page passes `view` (from `searchParams`) as a prop. When a render arrives where `view` differs from the value captured at click time, the new data has landed → dimming releases in the same render the new posts appear. A **fail-soft 8s timeout** releases a stuck state if navigation resolves without the view prop ever changing (fast A→B→A click whose final URL equals the starting URL — the view prop can't distinguish \"same data arrived\" from \"nothing happened\").
- **No-op clicks do nothing:** clicking the already-active tab issues no navigation and no dimming. The guard compares against `pendingView ?? view` (the *effective* view), so a fast A→B→A double-click still issues both navigations (last one wins) instead of swallowing the second click against a stale prop.
- `FeedSwitcher` gained an optional `onSwitch` callback — the wrapper delegates navigation through it; without the prop it keeps its own `router.push` (standalone usage, existing tests unchanged).
**Test note:** jsdom does not implement the reflected `inert` IDL property (`element.inert === undefined`); assert on the `inert` **attribute** (`toHaveAttribute(\"inert\")`) — React 19 renders `inert=\"\"` when true and omits it when false, which is the real contract.

### Account recovery form stuck on "Submitting…" — hand-rolled pending flag never reset (11 Sep 2026)
**What:** `/auth/recovery-request` hung on "Submitting…" forever and no row reached `recovery_requests`. The page used `useFormState` (deprecated, from `react-dom`) plus a manual `const [isSubmitting, setIsSubmitting] = useState(false)` set to `true` in the button's `onClick` and **never reset** — so the button stuck regardless of the action's outcome.
**Fix:** rewrote to the convention every other auth form uses (`login`, `reset-password`, `update-password`): `const [state, formAction, isPending] = useActionState(action, undefined)` from `react`. `isPending` is React's built-in action-pending flag — flips true during submit, false when the action resolves, no manual reset. Button is `disabled={isPending || isSubmitted}`.
**Rule:** never hand-roll form-pending state with `onClick`+`useState` alongside a server action — use `useActionState`'s third return (`isPending`). A pending flag with no reset path is a stuck-UI bug waiting to happen.

### Admin "Automated Merge" was broken to the foundation — browser→Supabase, phantom columns, missing RPC (11 Sep 2026)
**What:** the `/admin/recovery` merge feature looked complete but was non-functional end to end, for three independent reasons:
1. **Browser→Supabase violation.** `recovery-cards.tsx` (a `"use client"` component) imported `createClient` from `@/lib/supabase/server` and queried Supabase directly in the browser — violates the #1 rule (no browser→Supabase; corporate DNS blocks `*.supabase.co` and the service-role key isn't available client-side). The search silently did nothing. Fixed by moving search and merge into admin-gated server actions (`searchProfileByEmailOrName`, `resolveAndMerge`) in `admin/recovery/actions.ts`.
2. **Phantom columns.** The search queried `profiles.email` / `profiles.full_name`, which **do not exist** — `profiles` has `id` and `display_name`; the user's email lives only in `authjs_users`. The search now goes through `authjs_users(email, name)` and maps to `profiles` by `id` (= `authjs_users.id`). **Lesson:** email is an Auth.js fact, not a profile column — lookup by email must hit `authjs_users`.
3. **Missing RPC.** `merge_user_accounts` was called by the code and declared in `database.types.ts` but **never created** in any migration; its `verify_merge.sql` test referenced an imagined schema (`profiles.email`, `posts.content`, a `connections` table) and had never run.
**The merge RPC (`20260911120000_merge_user_accounts.sql`):** a `security definer` plpgsql function reassigning ~24 FK columns across 20 tables from old→new profile in one implicit transaction, then deleting the old `authjs_sessions`/`authjs_accounts`/`authjs_users`/`profiles` rows. **Conflict handling:** 8 tables carry unique constraints (`follows` PK; `connection_requests`/`conversations` `least/greatest` pair indexes; `reactions`; `vattam_members`; `blocks`; `vouches`; `reports`; plus `affiliations` unique-stint and `push_subscriptions.endpoint`) — the old row that would collide with a new-user row (or become self-referential, e.g. old-follows-new → follower=followee) is **dropped**, the rest repointed. `messages.sender_id` is repointed and a duplicate conversation's messages are moved before the dup conversation is dropped.
**Three gotchas hit on apply:**
- **Auth.js columns are Prisma camelCase** — `authjs_accounts."userId"`, `authjs_sessions."userId"` must be double-quoted (`set search_path=''` also forces `public.` prefixes everywhere).
- **A stray untracked `merge_user_accounts(uuid, uuid)` overload existed on the live DB** (secdef off, not in migration history). `drop function if exists ...(text,text)` didn't touch it — left in place it's a PostgREST overload-resolution landmine. Added `drop function if exists public.merge_user_accounts(uuid, uuid)` and dropped it live.
- **Postgres grants EXECUTE to PUBLIC by default** — the new function showed `anon`/`authenticated` execute. Added `revoke all on function ... from public, anon, authenticated;` (per §3): a destructive merge must never be reachable via the public anon key; only the service role (server action) calls it. Verified ACL is `postgres`/`service_role` only.
**Design decision:** the OLD account is never chosen by the admin — it's resolved server-side from the recovery request's verified `requested_email` (`authjs_users.email → id`), so a typo can't retire the wrong account. The admin only searches/picks the target (new) account.

### `resolveAppeal` was missing its admin guard and swallowed restore failures — fixed (15 Sep 2026)
**What:** `src/app/admin/appeals/actions.ts::resolveAppeal(appealId, status, resolvedBy)` had two bugs the tests+review caught:
1. **No authorization.** It had no `auth()` + `isAdmin()` guard and trusted `resolvedBy` from its caller — unlike every other admin action. As a `"use server"` export it's directly invocable; a non-admin could approve their own appeal and self-unsuspend/self-restore.
2. **Swallowed restore errors.** On an approved appeal it `await`ed `unsuspendUser`/`restorePost`/`restoreComment` but discarded their `{ error }` return, then unconditionally set `status='approved'` and returned `{ success: true }`. If the restore failed (Unauthorized, DB error, missing content), the admin saw success while the content stayed removed / the user stayed suspended.
**Fix:** added the standard guard (`const session = await auth(); if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" }`), **derived `resolvedBy` from the session** and dropped the trusted third param (callers in `admin/appeals/page.tsx` updated), captured each restore's return and `return { error }` before the status update if it failed, and switched not-found + update-failure from `throw` to a returned `{ error }` (consistent with `updateRecoveryStatus`). Also added a `default` arm returning an error for an unknown `target_type`. Regression tests: non-admin/unauthenticated → Unauthorized (no restore, no update); restore failure → error and no status update.
**Rule:** every `"use server"` admin action starts with the `auth()`+`isAdmin()` guard and derives the actor id from the session — never accept an actor/`resolvedBy` id as a parameter (it's forgeable). And when an action orchestrates other fallible actions, check each return before committing the "done" state.

### Appeal + content-removal-feedback branch shipped without compiling — adding a `NotificationType` union member is a repo-wide obligation (15 Sep 2026)
**What:** the appeal-mechanism / content-removal-feedback features (prior session) were feature-complete but the branch did **not** typecheck — `npx tsc --noEmit` surfaced ~30 errors the green test suite never caught (the Supabase mock doesn't resolve real types; Vitest doesn't run `tsc`). Root causes, all mechanical:
- **Two new `NotificationType`s (`content_removed`, `account_suspended`) added to the union, but the four exhaustive `Record<NotificationType, …>` maps weren't updated** — `CATEGORY_OF` (notification-prefs), `NOTIF_SUFFIX` + `NOTIF_HREF` (notification-item), `MESSAGE` (push/dispatch route), and the `hrefFor` switch (which then "lacked an ending return" because the switch was no longer exhaustive). TS flags the missing keys; without a `tsc` run they ship as latent crashes at delivery time.
- **`FeedItem` didn't declare `removed_at`/`removed_reason`**, but `getPost`/`getPostsByUser` now return them → object-literal error at the return.
- **`account-suspended/page.tsx` used `<Link>` without importing it** — a straight build break on that route.
- **A `whiteHiteSpace` typo** in `admin/appeals/page.tsx`.
- **The `appeals` table lived only in a *pending* migration**, so `database.types.ts` had no `appeals` entry — every `.from("appeals")` / `appeal.target_type` failed `tsc` until the migration was applied and types regenerated (see below).
**Rule:** adding a member to `NotificationType` (or any union backing a `Record<Union, …>`) is a repo-wide obligation — grep every `Record<NotificationType` and every exhaustive `switch (type)` and fill the new arm. And **run `npx tsc -p tsconfig.json --noEmit` before declaring a feature done** — a green Vitest suite is necessary but not sufficient; the mock resolves no PostgREST/DB types, so wrong columns, missing table types, and non-exhaustive maps only show up under `tsc` (this is already a CLAUDE.md DB-types rule; this branch is the concrete cost of skipping it).

### `appeals` table: RLS-enabled, zero policies (service-role-only) — dropped a `USING (true)` world-read policy before applying (15 Sep 2026)
**What:** `20260912100000_appeals.sql` (the appeal table) shipped with `CREATE POLICY "Appeals are world-readable" … FOR SELECT USING (true)` alongside `REVOKE ALL … FROM anon, authenticated`. The policy was **inert** (RLS is a second gate on top of GRANTs — with the grant revoked, no role can exercise the policy) but a latent hole: the moment anything re-grants `anon` (Supabase's legacy auto-expose default, a future migration, a console tweak — see §3), every appeal `reason`/`requester_email` would be world-readable via the public key.
**Decision:** dropped the two `CREATE POLICY` lines. The table keeps `ENABLE ROW LEVEL SECURITY` with **no policies** — the correct posture for a table read/written only via the service-role key (which bypasses RLS): deny-by-default to every non-service role. All appeal reads go through admin-gated server actions on the service role, so nothing functional changed.
**Applied + verified:** `supabase db push --linked` (only pending migration), `npm run gen:types` (adds `appeals` to `database.types.ts`, clears the `tsc` errors), then §3 checks — `pg_class.relrowsecurity = true` and zero `anon`/`authenticated` rows in `information_schema.role_table_grants`.
**Rule:** for a service-role-only table, RLS-enabled-with-no-policies is the goal, not a permissive `USING (true)` policy "for consistency." A policy that only fails safe because of a companion REVOKE is a loaded gun behind a safety.

### Discovery "smarter ranking" silently dropped `shared_vouches` — an `as SharedPerson[]` cast hid the regression from `tsc` (15 Sep 2026)
**What:** `20260915141711_discovery_smarter_ranking.sql` rewrote `people_with_shared_affiliations` to add `matching_skills`/`value_score` but its new `returns table (...)` **omitted** `shared_vouches` (added earlier by `20260904170000_vouch_weighted_ranking.sql`). `SharedPerson` still declared `shared_vouches` **and** `is_verified`, and `getPeopleWithSharedPast` returned the raw RPC rows via `(data ?? []) as SharedPerson[]`. The cast asserted both fields existed, so `tsc` stayed green while at runtime `person.shared_vouches` was `undefined` (vouch-weighted ranking silently disabled) and `is_verified` was never populated (the RPC never returned it — it is enriched separately, like `getProfile` does). The migration header even claimed "additive changes only," which was false.
**Fix:** new migration `20260915160000_discovery_ranking_restore_vouches.sql` re-adds `shared_vouches` and folds it into `value_score` (`shared_count + shared_vouches + skill_overlap*5`); `getPeopleWithSharedPast` now enriches `is_verified` via `getVerifiedProfileIds` and drops the cast; the integration test gained a case asserting the enrichment (which would have caught this). Also fixed two scoring bugs found in the same review: `array_agg(s)` -> `array_agg(distinct s)` (duplicate skills were double-counting) and case-insensitive interest/skill matching via `lower()` (free-form text, "React" != "react").
**Rule:** an `as SomeType[]` cast on an RPC/query result defeats the one safety net that makes wrong RPC shapes a compile error (per the CLAUDE.md DB-types rule). Never cast an RPC result to a hand-maintained type — spread the typed rows and enrich the missing fields explicitly, so a dropped column is a `tsc` error, not a silent `undefined`. Corollary: changing an RPC return type is not "additive" just because the app still compiles — verify the *consumer* type still matches the *actual* returned columns.

### Profile-richness Phase A UI (`PersonCard`, `SkillChip`, discovery-card `MatchBadge`) shipped as dead code (15 Sep 2026)
**What:** the plan claimed `PersonCard` "leads with matching_skills and displays the MatchBadge," but `PersonCard` is rendered nowhere (`grep "<PersonCard"` -> no hits; the discovery page renders `VattamPersonCard`), and `getPeopleWithSharedPast` has no live caller besides its test. The discovery-card value UI is therefore not surfaced. Left as-is (not deleted) since it is the intended Phase A surface pending wiring, but flagged so it is not mistaken for shipped. Also: `MatchBadge` labelled itself "skills align with your interests" but was used on the Kalam feed where `match_score` is reciprocal-*intent* (ask/offer/share), not skill overlap — the badge now takes explicit `show`/`label` props so each surface states its own honest meaning.
**Update (16 Sep 2026): the dead code is now wired and live.** The Discovery → People tab (`src/app/discovery/people/page.tsx`) consumes `getPeopleWithSharedPast` and renders `PersonCard` per person, with `MatchBadge` ("Their skills align with your interests") when `matching_skills` is non-empty and a `SkillChip` per matched skill; an "add your interests" nudge appears when the viewer has no interests set. `MatchBadge` is also live on the Kalam post card (`kalam-post-card.tsx`) with its own honest label ("Their intent matches yours"). The entry above describes the 15 Sep state only.

### Account-recovery merge: never pre-arm a destructive default from user input (15 Sep 2026)
**What:** the admin recovery card auto-*selected* the merge target from the user-supplied `contact_email` (a `useEffect` → `findAccountByEmail` → `setTarget`). Because the merge deletes the source account and moves its history onto the target, this let a recovery request effectively pick its own victim: an attacker files a request naming a victim's `requested_email` with the attacker's own email as `contact_email`, and a distracted admin sees a pre-armed green "auto-matched" target and one click hands over the account. The `recovery_requests` INSERT policy was also `WITH CHECK (true)` with no `TO` clause, so it applied to `public` (every role), not just the intended anon submitter.
**Decision:** (1) never auto-select the target — the contact-email match is shown as a NON-selected suggestion with an explicit "Use this account" button, so arming the destructive action is always a deliberate admin click; the confirm-merge dialog remains the final gate. (2) Lock `recovery_requests` to **service-role-only** (RLS enabled, NO policies, all anon/authenticated grants revoked — matching the `appeals` posture). A first cut merely scoped the INSERT policy `TO anon, authenticated`, but verification revealed anon/authenticated still held full CRUD table GRANTs from Supabase's legacy auto-expose default (§3) — and the policy was unnecessary anyway, since `submitRecoveryRequest` writes via the service-role client (bypasses RLS), exactly like appeals. No email-verification round-trip this pass; manual `proof_text` review remains the identity gate.
**Rule:** a destructive, irreversible action must never be pre-loaded from untrusted input. A suggestion is fine; a pre-selected default that a single click executes is a loaded gun. And before adding a policy to make anon access work, check whether the write already goes through the service role — if so the correct posture is service-role-only (revoke grants, no policies), not a new anon policy layered over pre-existing CRUD grants. Always run the §3 grant check after touching a public table's access.

### Merge must repoint the TARGET side of moderation rows, not just the actor side (15 Sep 2026)
**What:** `merge_user_accounts` repointed `reports.reporter_id` and `moderation_actions.actor_id` (rows the old user authored) but not `reports.target_id` / `moderation_actions.target_id` when `target_type='user'` (rows ABOUT the old user). Both are plain `text`, not FKs, so the final `delete from profiles` didn't fail — it just left those rows pointing at a deleted id, silently orphaning the moderation trail about the recovered user. Added the two `target_id` repoints (with a collision guard on `reports`' unique `(reporter_id, target_id)` index) via a `create or replace` in a new migration (the original is already applied; signature/return unchanged so no DROP).
**Rule:** when merging/deleting an entity, audit BOTH directions of every reference — rows the entity authored AND rows that point AT it. A polymorphic `(target_type, target_id)` column is easy to miss precisely because it isn't a declared FK, so nothing errors when it dangles.

### Appeal restore passed an appeal id into a report_id FK column — silently dropped the audit row (15 Sep 2026)
**What:** `resolveAppeal` called `restorePost(target_id, appeal.id)` / `restoreComment(target_id, appeal.id)`, where the 2nd arg is `reportId` → written to `moderation_actions.report_id` (`uuid references reports(id)`). An appeal id is not a report, so the insert violated the FK; but `logModerationAction` is fail-soft (Supabase returns errors in the result object, not a throw), so the failed insert was swallowed and NO audit row was written for any appeal-driven restore. Fix: `restorePost`/`restoreComment` gained a separate optional `detail` param; `resolveAppeal` passes `reportId: undefined` and records `detail: "appeal <id>"`. The reports flow (`admin/reports/page.tsx`) still passes a real `reportId` — the legitimate FK use — so both params coexist.
**Also fixed same pass:** appeal `profile_id` now taken from the session (`auth()`), never a form field (a user could previously attribute an appeal to another profile); the removed-content→appeal notification and inline error surfacing (`useTransition` client `AppealActions`, `revalidatePath("/admin/appeals")`); dropped the unused `.select()` after the appeal insert.
**Rule:** a fail-soft logger hides FK/shape mistakes — the write "succeeds" from the caller's view. When a column is a FK, the value's provenance matters: don't pass an id from one domain (appeals) into a slot typed for another (reports). Reserve fail-soft for genuinely optional side effects, and keep the id domains distinct in the type signature.

### Moderation "Tap to appeal" notifications landed on the feed — two surfaces, two href paths (15 Sep 2026)
**What:** `content_removed`/`account_suspended` notifications advertise "Tap to appeal" but neither surface built the appeal deep-link. The server-rendered list (`getNotifications`, via the navbar) had no branch for them, so they fell through to the `/feed/<postId>` fallback — a dead post the removed author can't even open. The polled bell panel (`/api/notifications`) computes no `href` at all and relies on the client `NOTIF_HREF` fallback in `notification-item.tsx`, whose `content_removed` builder can't see `entity_type` and so dropped the `type` param (defaulting the form to `type=account`). Two independent render paths, both wrong in different ways.
**Fix:** add a moderation branch to `getNotifications` building `/auth/appeal-request?type=<post|comment|account>&id=<entity_id>` (account_suspended stores entity_type 'user' → mapped to the form's 'account'); mirror the same resolution in the `/api/notifications` route (an `appealHref` helper) so the bell panel carries a correct server `href` too. Regression tests assert both types route to the appeal form.
**Rule:** when the same notification is rendered by two code paths (server list + polled API), href/label resolution must live in — or be mirrored across — both. A client fallback that lacks a field the server has (here `entity_type`) will silently mis-route; don't rely on it for links whose shape depends on that field.

### Discovery matching: shared Vattams + want_to_learn enter the rank score; post_topics deliberately excluded (18 Sep 2026)
**Problem:** discovery ranking used only shared orgs, vouches, and skill/interest overlap. The graph also knows *"we're both in the Entrepreneurship circle"* and *"they want to learn what you're into"* — the mentorship-payoff signals the roadmap item "Stronger affiliation matching" called for.
**Decisions:**
- **Shared Vattams weighted 3×** per circle in `people_with_shared_affiliations` (new `shared_vattam_names text[]` column, displayed as purple chips on `PersonCard`). A circle is a *chosen* community, so it's a stronger intent signal than a passive affiliation overlap, but weaker than a direct skill/learning match.
- **`want_to_learn` overlap weighted 5×** per matched interest (new `matching_topics text[]` column, gold chips + `MatchBadge`). `want_to_learn` is free-form prose (not a comma list), so the match is `lower(want_to_learn) ~* ('\\y' || lower(interest) || '\\y')` — whole-word(s), case-insensitive, with `\\y` so punctuation counts as a boundary ("ai" matches "AI/ML"). Exact skill/interest matching stays `lower() = any(...)`.
- **`vattam_people` now ranks by shared-Vattam count** (its `shared_vattam_names` was already returned for display but never ranked): `shared_count desc, cardinality(shared_vattam_names) desc, shared_vouches desc, display_name`.
- **`post_topics` deliberately NOT added as a person-ranking signal.** A `##topic` post already writes the parent Vattam's `post_vattams` row, so its Kalam-surface value is already captured by the affiliation gate + the shared-Vattam weight above. Co-occurrence of raw topic tags between *people* (not posts) has no table backing and is noise at alpha scale. Revisit only with real engagement data.
- **Weights (1 / 5 / 5 / 3) are in the SQL, not `constants.ts`** — they're ranking heuristics owned by the RPC; tune via a new migration, same as before.
**Migration:** `20260918100000_discovery_richer_signals.sql` — DROP + CREATE both RPCs (return-type change). Bodies copied from the live definitions (the repo's migration history has drifted before). Applied + verified live: a SAP co-affiliate with 1 shared Vattam scores 5 (1 org + 1 vouch + 3×1 Vattam).
**Types rule followed:** `SharedPerson` gained the two new fields and the query spreads the typed RPC rows (no `as` cast), so a future dropped column is a `tsc` error. Tests: new `person-card.test.tsx` (badge/chip surfaces) + extended `discovery.queries.test.ts` fixtures.

### Vattam People is now hard-gated on shared affiliation (18 Sep 2026)
**Problem:** `vattam_people()` (the "People in this Vattam" section) drove off the circle's full membership and attached the caller's shared-affiliation overlap with a `LEFT JOIN` used **only for `ORDER BY`** — so members the caller shared no organization with were still listed (`shared_count = 0`, sorted last). That was inconsistent with every other person surface (discovery People, Kalam posts, org members), all of which are hard-gated on ≥1 shared affiliation — the product's core primitive.
**Decision (product call, owner-directed):** make the gate strict. A Vattam is a place you meet *affiliated* people, not a public directory of its membership. Migration `20260918150000_vattam_people_affiliation_gate.sql` turns the `left join overlap` into an inner join — members without ≥1 shared organization are excluded. Ordering is unchanged (shared count → shared Vattams → vouches → name). The return type is unchanged, so `CREATE OR REPLACE` sufficed and `database.types.ts` needed no regeneration.
**Why a migration, not a client filter:** the gate belongs in the RPC with the rest of the person surfaces; filtering in the page would make the empty state lie about who is actually in the circle (member counts, etc.) and leave the un-gated RPC callable.
**Empty state:** the page's existing `EmptyPeopleState` ("No one in your affiliation network has joined this Vattam yet") now renders for callers with no co-affiliated members — it was already written for exactly this case.
**Verification:** `supabase/tests/verify_vattam_people_gate.sql` (rolled-back fixture proving the gate from every direction). No app-code change; `npm test` green.
**Known cold-start trade-off:** like the discovery gate, this means a Vattam People list is empty until you share an affiliation with a member — accepted deliberately (see "grade, don't gate": the gate throttles *active reach* from strangers, and Kalam + discovery already enforce the same standard). Revisit if invite clusters make this feel too thin.

### Kalam is intent-only — plain tagged posts don't belong there (4 Sep 2026)
**Bug found post-merge:** `vattam_feed` pulled *every* post tagged to a Vattam and used `intent` only for ranking — so a plain `#Vattam` post (intent null) from an unconfirmed (T0) author appeared in the Kalam. That contradicted the surface's own framing (\"asks, offers & shares\") and leaked past the slice-8 gate (which blocks T0 from *intent* posts but not from plain tagged posts).
**Fix:** `vattam_feed` now filters `where p.intent is not null` (migration `20260904180000`, CREATE OR REPLACE — same return type). Applies to the caller's own posts too, so the Kalam is uniformly intent-only. This makes the two rules reinforce: only T1 authors can create intent posts, and only intent posts appear in the Kalam → only confirmed people are ever in a Kalam. Plain tagged posts remain in the main feed.

### Post limit raised 3000 → 10000 chars; lists added to the rich text editor (18 Sep 2026)
**Problem:** the post length cap was `POST_MAX = 3000` hardcoded **independently in three files** (`post-composer.tsx`, `post-menu.tsx`, `actions.ts`) — a drift trap (the server cap silently truncates/errors while the client counter could disagree). It measures **plain-text length** (tags stripped), not words. The editor also had no list support: TipTap `StarterKit` already includes `BulletList`/`OrderedList` (the `toggleBulletList`/`toggleOrderedList` commands existed), but the toolbar had no buttons — and the server allowlist sanitizer only permitted `{p, strong, em, u, a, br, span}`, so list HTML would have been **stripped on save** even if typed.
**Changes:** (1) `POST_MAX = 10000` lives in one shared constant, `src/features/posts/constants.ts`, imported by all three consumers — client counter/submit-gate and server enforcement can no longer diverge. No DB change (body is `text`, no column limit). (2) Bullet + numbered list buttons added to `RichTextToolbar` (StarterKit's lists were already loaded by every editor — composer, edit menu, comment composer). (3) Sanitizer allowlist gained `ul`/`ol`/`li` (no attributes allowed on them); `.k-rte-wrap .ProseMirror` and `.k-post-body` CSS render lists with proper padding/list-style (rendered posts are a single HTML column, so no extra `k-` class plumbing was needed). (4) Tests: limit test updated to 10000/10001; sanitizer tests assert list tags pass through and wrapped `<li><p>` survives.
**Rule:** a cap enforced in both UI and server action must be a single shared constant, never duplicated literals — two copies is a bug, three is an accident waiting to happen.

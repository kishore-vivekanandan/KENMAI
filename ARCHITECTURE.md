# Architecture

This document captures the data model, design decisions, and feature plan for Kaenmai. It is a
living design doc — expect it to change as the product is validated.

## Guiding principles

1. **Modular monolith first.** One Next.js app, one Postgres database. Split
   into services only when a component becomes a real bottleneck.
2. **The affiliation is the primitive.** Unlike a generic social network, the
   core object is not the "friend" edge — it is the *shared past affiliation*
   that two users have in common. The graph is built on top of that.
3. **Validate before you scale.** Every infrastructure choice is the cheapest
   one that answers "will people use this?" (see the staged evolution in the README).
4. **No direct browser → Supabase calls. Ever.** All client-side data fetching
   must go through Next.js API routes on `kaenmai.vercel.app`. See the
   [Browser data fetching rule](#browser-data-fetching-rule) section below.

---

## ⚠️ Browser data fetching rule

> **Mandatory:** Client Components (`"use client"`) must NEVER import from
> `@/lib/supabase/client` or call `supabase.co` directly.

**Why:** Corporate networks (and some ISPs) use DNS security filters (e.g. Cisco
Umbrella) that intercept or block connections to `*.supabase.co`. This breaks
any browser-to-Supabase call. It also leaks implementation details (Supabase
project URL) to users.

**The rule:**
- ✅ Server Components, Server Actions, API routes → use `createClient()` from `@/lib/supabase/server`
- ✅ Client Components → use `fetch("/api/...")` to call your own Next.js API routes
- ❌ Client Components → never `import { createClient } from "@/lib/supabase/client"`
- ❌ Client Components → never call `supabase.from(...)`, `supabase.rpc(...)` etc. directly

**This rule applies to file uploads too.** Avatar uploads go to `/api/profile/avatar` (a Next.js API route), which then uploads to Supabase Storage server-side. The browser never touches `supabase.co` — not even for storage.

**Current browser-safe API routes (all go through `kaenmai.vercel.app`):**

| Route | Purpose |
|-------|---------|
| `GET /api/notifications/count` | Unread bell + message badge counts (polled every 20s) |
| `GET /api/notifications` | Full notification list for bell panel |
| `GET /api/messages?conversation_id=` | Message thread polling (every 5s) + side panel load |
| `GET /api/search/typeahead?q=` | Navbar search dropdown |
| `GET /api/search/org-members?org_id=` | Org member expansion in search results |
| `GET /api/organizations/search?q=&kind=` | Affiliation autocomplete |
| `POST /api/profile/avatar` | Avatar image upload → Supabase Storage |

When adding new client-side data fetching, always add a new `/api/*` route
rather than importing the Supabase client into a Client Component.

---

## The core insight, modeled

A generic network stores a symmetric `friendship(user_a, user_b)` edge. Kaenmai
instead stores each user's affiliations, then *derives* potential connections
from overlaps:

```
Kishore  ──affiliation──▶  SAP (2017–2021)  ◀──affiliation──  Ravi
Kishore  ──affiliation──▶  IIT              ◀──affiliation──  Priya

  ⇒ "You and Ravi both worked at SAP between 2017 and 2021."
  ⇒ "You and Priya both studied at IIT."
```

The overlap is the *reason to connect* — surfaced by the discovery engine
before any explicit connection exists.

---

## Authentication architecture

### Auth.js (NextAuth v5) for OAuth

Google and LinkedIn OAuth go through **Auth.js**, not Supabase Auth. This means:
- OAuth callbacks hit `kaenmai.vercel.app/api/auth/callback/google` — no Supabase domain in the browser
- Sessions stored in Supabase Postgres via **Prisma** (`@prisma/adapter-pg`) in 4 tables: `authjs_users`, `authjs_accounts`, `authjs_sessions`, `authjs_verification_tokens`
- Account linking: same email across Google + LinkedIn links to one `authjs_users` row (one `profiles` row, no duplicates)
- Session available server-side via `await auth()` from `src/auth.ts`

### Email + Password auth

Email/password signup, signin, and password reset still use **Supabase Auth** directly (via the anon key client-side). Email verification links point to `kaenmai.vercel.app/auth/callback` via custom email templates. Gmail SMTP (`kaenmai.admin@gmail.com`) handles delivery.

### Database access pattern

All server-side DB queries use the **Supabase service role key** (bypasses RLS). Access control is enforced at the application layer — every protected page calls `await auth()` and redirects to `/login` if no session. RLS policies remain in place as a safety net but are not the primary enforcement layer.

### Profile auto-creation

When a user signs in via OAuth for the first time, the Auth.js `session` callback automatically creates a row in `public.profiles` (id = Auth.js user UUID). This ensures every authenticated user has a profile row before any page renders.

### Key files

| File | Role |
|------|------|
| `src/auth.ts` | Auth.js config — providers, session callback, profile creation |
| `src/app/api/auth/[...nextauth]/route.ts` | Auth.js route handler |
| `src/lib/supabase/server.ts` | Service-role Supabase client for server actions/pages |
| `src/lib/supabase/admin.ts` | Same as server.ts (used in auth.ts context) |
| `src/lib/supabase/client.ts` | Anon-key browser client (not used for data — kept for Supabase Auth email flow only) |
| `prisma/schema.prisma` | Auth.js session tables schema |
| `prisma.config.ts` | Prisma connection config (pgbouncer transaction mode) |

---

## Data model

Full entity chain:
`authjs_users → profiles → affiliations → organizations → follows → connection_requests → posts → comments → reactions → conversations → messages → notifications → vattams → vattam_members → profile_skills`

### Auth.js session tables (managed by Prisma)

- **authjs_users** — Auth.js user identity (id = UUID, email, name, image). 1:1 with `profiles`.
- **authjs_accounts** — linked OAuth providers per user (Google, LinkedIn). Multiple accounts per user supported for account linking.
- **authjs_sessions** — active browser sessions with expiry.
- **authjs_verification_tokens** — tokens for email verification / password reset.

### Core entities

- **profiles** — 1:1 with `authjs_users`. Display name, headline,
  avatar, location, bio, verification status. `id` is `text` (matches Auth.js UUID).
  Auto-created by the Auth.js `session` callback on first login.
- **organizations** — canonical entities users affiliate with: companies,
  universities, schools, communities, sports. De-duplicated via `find_or_create_organization()`
  RPC so overlaps are computable (everyone who types "SAP" maps to one org row).
- **affiliations** — the core primitive. `(profile_id, organization_id, role,
  started_on, ended_on)`. A user's history of past (and present) belonging.
  Dates stored as `date` type; accepts `YYYY-MM` input (coerced to first of month).
- **follows** — directed, instant follow edge. Capped at **1,000** per user.
  Follows and connections are **independent** — disconnecting does not remove follows.
  A user can follow someone they are not connected to and vice versa.
- **connection_requests** — mutual explicit requests with optional note.
  `pending → accepted / declined`. Capped at **150 connections** per user.
  Enforced by DB trigger with row-level locking.
- **posts** — rich text content authored by a profile. Body stored as HTML (TipTap output)
  or plain text (legacy). Sanitized on write (server action) and read (post-card).
  Optional `vattam_id` FK — tags a post to an interest circle. The `feed()` RPC LEFT JOINs
  `vattams` and returns `vattam_name`, `vattam_emoji`, `vattam_slug` for tagged posts.
- **comments** — replies to posts (plain text).
- **reactions** — typed reactions on posts: like / celebrate / insightful / support.
- **conversations** — one row per accepted-connection pair (canonical order enforced by trigger).
- **messages** — 1:1 direct messages within a conversation.
- **notifications** — per-profile activity feed. Types: `follow`, `connection_request`,
  `connection_accepted`, `post_reaction`, `post_comment`, `direct_message`.
- **vattams** — curated interest circles (app-owner seeded, not user-created). Fields: `name`,
  `slug` (unique), `description`, `emoji`. Initial eight: Running, Painting, Public Speaking,
  AI, Reading, Fitness, Entrepreneurship, Leadership. New circles added via SQL INSERT.
- **vattam_members** — a user's membership in a Vattam. `can_help_with text[]` (free-form tags),
  `availability text[]` (CHECK: subset of `{questions, mentorship, coffee_chat}`). Unique on
  `(profile_id, vattam_id)`. Upsert pattern: joining again updates availability without duplication.
- **profile_skills** — 1:1 extension of profiles. `skills text[]` and `interests text[]`,
  both free-form comma-split on the client. Omitted if empty (no row created until first save).

### Supabase Storage

| Bucket | Public | Max size | Allowed types |
|--------|--------|----------|---------------|
| `avatars` | Yes | 5 MB | image/jpeg, image/png, image/webp, image/gif |

One file per user: path = `{userId}` (no extension). Upsert on re-upload.
RLS: public read, authenticated write only to own file (`name = auth.uid()`).
Avatar URLs stored in `profiles.avatar_url` with a `?t={timestamp}` cache-bust suffix on upload.

### Network limits

| Resource | Limit | Enforcement |
|----------|-------|-------------|
| Connections | 150 | `respond_to_connection_request()` RPC with row lock |
| Following | 1,000 | `enforce_following_limit()` trigger |

### Row Level Security

RLS is enabled on all tables. Since the service role key is used server-side, RLS functions as a safety net rather than the primary enforcement layer. All tables have minimal `world_read` policies. Write access is enforced in application code via Auth.js session checks.

### Identity column types

All user-identity columns (`profiles.id`, `author_id`, `profile_id`, `follower_id`, etc.) are `text` type — not `uuid`. This allows Auth.js UUIDs and any future auth provider IDs to be stored without type conflicts. The `authjs_users.id` column generates UUIDs via `gen_random_uuid()::text`.

---

## Key RPCs (PostgreSQL functions)

All RPCs accept an explicit `p_user_id text` parameter — they no longer use `auth.uid()` since the service role key is used server-side.

| Function | Signature | Purpose |
|----------|-----------|---------|
| `find_or_create_organization` | `(name, kind)` | Atomic org dedup via slug |
| `people_with_shared_affiliations` | `(p_user_id)` | Discovery feed — affiliation-overlap ranked |
| `shared_affiliations` | `(p_user_id, target)` | Shared orgs between two users |
| `feed` | `(p_user_id)` | Posts from self + follows + accepted connections |
| `network_counts` | `(p_user_id)` | Connection + following counts |
| `respond_to_connection_request` | `(p_user_id, p_request_id, p_status)` | Atomic accept with limit enforcement |
| `get_or_create_conversation` | `(p_user_id, p_other_id)` | Find/create DM conversation (connections only) |
| `mark_notifications_read` | `(p_user_id)` | Batch mark all unread notifications read |
| `search_people` | `(p_user_id, query, sort, org_type, org_name)` | Affiliation-gated people search |
| `search_posts` | `(p_user_id, query)` | Tiered post search (own → connections → peers) |
| `search_orgs` | `(p_user_id, query)` | Org search with peer member count |
| `search_org_members` | `(p_user_id, org_id, limit, offset)` | Paginated org member list |
| `vattam_people` | `(p_vattam_id, p_user_id)` | Vattam members ranked by affiliation overlap with caller; LEFT JOIN so zero-overlap members appear last |
| `vattam_member_counts` | `()` | Member count per vattam — used to annotate the Vattam browser grid |

---

## UI / Design system

All styling uses a custom `k-` prefixed CSS class system defined in `src/app/globals.css`.
No Tailwind utility classes in components. Key classes:

- Layout: `k-page`, `k-page-chat`, `k-card`, `k-card-link`
- Typography: `k-page-title`, `k-section-title`, `k-back`, `k-label`, `k-label-hint`
- Buttons: `k-btn-primary`, `k-btn-outline`, `k-btn-ghost`
- Forms: `k-input`, `k-label`, `k-filter-bar`
- Navigation (desktop): `k-navbar`, `k-nav-link`, `k-search-input`, `k-typeahead`
- Navigation (mobile): `k-bottom-nav`, `k-bottom-nav-item`, `k-bottom-nav-badge`
- Engagement: `k-reaction`, `k-chip`, `k-counter`, `k-badge`
- Messaging: `k-msg-bubble`, `k-msg-thread`, `k-msg-composer`, `k-side-panel`
- Notifications: `k-panel`, `k-notif-item`
- Rich text editor: `k-rte-wrap`, `k-rte-toolbar`, `k-rte-btn`, `k-rte-divider`, `k-rte-link-row`
- Rich text output: `k-post-body` (HTML post rendering)
- Mobile sign-out: `k-mobile-signout`, `k-mobile-signout-btn`

Fonts: **DM Sans** (primary) + **Inter** (fallback), loaded via `next/font/google`.
Palette: navy `#1E2A3B` (navbar), teal `#0D9488` (accents), cool-gray `#F1F4F8` (surface).

### Mobile responsiveness

The app is fully responsive at both desktop (≥640px) and mobile (<640px):

| Pattern | Desktop | Mobile |
|---------|---------|--------|
| Navigation | Top navbar with text links | Fixed bottom tab bar (Feed/Discover/Connect/Profile) |
| Search | Persistent input in navbar | Icon that expands to full-width takeover (Instagram-style) |
| Sign out | Navbar button with icon | Profile page header icon button |
| Panels | Side panel (380px wide) | Full-screen slide-up |
| Message thread height | `calc(100dvh - 60px)` | `calc(100dvh - 52px)` |
| Page padding | `2.5rem 1.5rem` | `0.85rem 1rem`, extra bottom clearance for tab bar |

`100dvh` is used throughout (not `100vh`) to correctly account for mobile browser chrome.

---

## Rich text posts

Posts support bold, italic, underline, and hyperlinks via TipTap (headless ProseMirror wrapper).

### Storage
Post bodies are stored as HTML in the existing `body text` column — no schema change.

### Sanitization (defence-in-depth)
Both the client (TipTap's built-in safety) and server sanitize post HTML before storage/render.
Server-side uses `src/lib/sanitize.ts` — a zero-dependency allowlist sanitizer that strips
any tag/attribute not in `{ p, strong, em, u, a, br }` / `{ href, target, rel }`.

**Why not `isomorphic-dompurify`?** It requires `jsdom` as a runtime peer dependency which
is not guaranteed on Vercel's Node.js lambdas. Using an external sanitizer caused 500 errors
on the feed page in production. The custom sanitizer is 30 lines, has no dependencies, and
runs identically in all environments.

### Backward compatibility
`isHtmlContent(body)` detects `/<[a-z][\s\S]*>/i`. All legacy posts are plain text — none
match, so they continue through the unchanged `linkify()` render path. No migration needed.

---

## Page routes

| Route | Description |
|-------|-------------|
| `/` | Public landing page |
| `/login` | Sign in / Sign up (Google, LinkedIn, Email+Password) |
| `/auth/callback` | OAuth + email verification callback |
| `/auth/reset-password` | Request password reset |
| `/auth/update-password` | Set new password after reset link |
| `/feed` | Social feed with time-based greeting (default post-login page) |
| `/discovery` | Vattam browser — curated interest circles |
| `/discovery/[slug]` | Vattam detail — join/leave, people ranked by affiliation overlap |
| `/connections` | Connection requests + accepted connections + following list |
| `/profile` | Edit profile + avatar upload + affiliations + skills/interests + Vattams summary |
| `/people/[id]` | Public person profile — affiliations shared, Vattams joined, skills/interests |
| `/messages` | Conversations list |
| `/messages/[id]` | Single conversation thread |
| `/search` | Search results page (Vattams / People / Posts / Orgs) |
| `/p/[id]` | Public (unauthenticated) post view — share link target |
| `/privacy` | Privacy policy |
| `/terms` | Terms of service |

---

## Learnings & decisions log

### Supabase direct browser calls blocked by corporate networks
**Problem:** Some corporate networks (Cisco Umbrella, Zscaler) intercept `*.supabase.co`
TLS certificates, causing browser→Supabase calls to fail with cert errors.
**Decision:** Hard rule — zero browser→Supabase calls. All client-side fetching goes through
Next.js API routes on the app's own domain. Supabase Realtime was replaced with polling.

### Replaced Supabase Realtime with polling
**Problem:** Realtime uses WebSocket connections directly to `*.supabase.co`, blocked by same
corporate cert interception.
**Solution:** Notifications poll every 20s; messages poll every 5s while a conversation is open.
These intervals are fine for a beta; real-time feel can be restored later with server-sent events
through the app's own domain.

### `isomorphic-dompurify` breaks on Vercel (jsdom missing)
**Problem:** `isomorphic-dompurify` silently requires `jsdom` as a peer dep. Locally `jsdom`
is present as a transitive dependency, but Vercel's serverless functions don't bundle it unless
explicitly declared — causing a 500 on the feed page.
**Lesson:** Never assume transitive dependencies are available in production. Prefer zero-dep
implementations for critical path code.
**Solution:** `src/lib/sanitize.ts` — 30-line pure-JS allowlist sanitizer, no runtime deps.

### `100dvh` instead of `100vh` for mobile message thread
**Problem:** `100vh` in mobile browsers includes the browser UI chrome (address bar, tab bar),
causing the message thread to overflow or hide the composer behind the browser's bottom bar.
**Solution:** `100dvh` (dynamic viewport height) correctly reflects the visible viewport area
and updates as the browser chrome shows/hides.

### `type="month"` for affiliation date inputs
**Problem:** `type="date"` on iOS Safari renders completely blank when empty — no placeholder,
no visual affordance. Users had no idea the field was a date picker.
**Solution:** `type="month"` renders a proper month/year picker on mobile. PostgreSQL's `date`
column accepts `YYYY-MM` and coerces it to the first of the month.

### Follows and connections are independent social primitives
**Decision:** Disconnecting a connection does NOT remove follows. Both are deliberate, separate
user actions. This means a user may still see a disconnected person's posts in their feed
(because they still follow them). This is expected behaviour — if a user wants to stop seeing
posts, they must explicitly unfollow from the Connections → Following section.
**Why this matters:** It matches how real social networks work (Twitter/X: unfollow ≠ unfriend).
Users who disconnect may still want to follow each other's content.

### TipTap for rich text — headless, React 19 compatible
**Alternatives considered:** Quill (abandoned, class-component internals incompatible with
React 19 concurrent rendering), Lexical (JSON-first output requires a second serialization step
to get sanitizable HTML), Draft.js (Facebook, deprecated).
**Choice:** TipTap — headless React hooks, HTML output natively, TypeScript-first, actively maintained.
Toolbar is fully custom (own `k-rte-btn` classes), no default Chrome stylesheet to fight.

### Avatar upload: server-side only, no presigned URLs
**Alternatives considered:** Client-side upload to Supabase Storage (direct), presigned URLs
(would require an API call to generate, then another to upload — two round trips).
**Choice:** `POST /api/profile/avatar` — browser sends the file to Next.js, which uploads
server-side using the service role key. One round trip, no Supabase URL in browser,
consistent with the no-direct-Supabase-calls rule.

### Mobile navigation: bottom tab bar, not hamburger
**Alternatives considered:** Hamburger menu (common on web), collapsing navbar (awkward for
a 4-item nav), icons-only in top navbar.
**Choice:** Fixed bottom tab bar — the universal pattern on native iOS/Android social apps
(Instagram, LinkedIn, Twitter/X). Thumb-reachable, always visible, matches user muscle memory.
Desktop keeps the text nav links in the top navbar unchanged.

### `auth.uid()` returns NULL when using the service role key

**Problem:** RPCs written with `auth.uid()` to identify the current user return `NULL` when
called server-side via the service role key. The service role bypasses the JWT context that
normally populates `auth.uid()`. This caused `vattam_people()` to return empty results for
every caller — `profile_id <> NULL` is always false in Postgres, eliminating all rows.

**Diagnosis:** Running `select auth.uid()` via `supabase db query --linked` confirmed it
returns `null`. The existing `people_with_shared_affiliations` RPC had the same design but
was never caught because it was rewritten early in development to accept `p_user_id text`.

**Rule:** Never use `auth.uid()` inside RPCs called from server-side code. Always accept an
explicit `p_user_id text` parameter and pass `session.user.id` from the TypeScript caller.
The existing RPC table in this doc reflects this — all RPCs take `p_user_id`.

**Fix:** Migration `20260823130000_fix_vattam_people_user_id.sql` — dropped the old
`vattam_people(uuid)` signature, replaced with `vattam_people(uuid, text)`.

### RLS policy `with check` does not auto-cast `uuid = text`

**Problem:** Postgres implicitly casts `uuid` to `text` in `WHERE` clauses and joins, but
**not** in RLS policy `with check` or `using` expressions. `(select auth.uid()) = profile_id`
where `profile_id` is `text` throws `operator does not exist: uuid = text` in a policy but
works fine in a query.

**Fix:** Explicit cast in all RLS policies: `(select auth.uid())::text = profile_id`.
The existing pre-Vattam migrations used this pattern implicitly (it worked because older
tables' `profile_id` columns were also `uuid` at migration-write time). As of the Vattam
migration, `profiles.id` is `text`, so all new FK columns referencing it must be `text` and
all RLS policies must use `::text`.

**Rule:** When writing RLS policies for tables where the FK target is `text`, always cast
`auth.uid()::text` explicitly. Do not assume Postgres will coerce across the boundary.

### `create or replace function` fails when return type changes

**Problem:** Postgres does not allow `CREATE OR REPLACE FUNCTION` when the return type
changes (new columns added to a `RETURNS TABLE`). It throws
`cannot change return type of existing function`.

**Fix:** Use `DROP FUNCTION IF EXISTS` followed by `CREATE FUNCTION` in the same migration.
This is safe as long as no other DB objects depend on the function signature (views, other
functions calling it). All RPCs in this codebase are called only from TypeScript — no DB-level
dependents — so dropping and recreating is always safe.

**Pattern used:** migrations `20260823150000` and `20260823160000` (feed RPC updates).

### Passing vattam list to PostComposer as a prop (not fetching in client)

**Decision:** `PostComposer` is a Client Component (needs TipTap, useState). Rather than
adding a `/api/vattams` route for it to fetch at runtime, the feed page (server component)
fetches `getAllVattams()` and passes the list as a prop. This avoids an extra round-trip
and keeps the no-direct-Supabase-browser-calls rule intact with no new API route needed.

**Pattern:** Server component fetches, passes as prop to client component. Works well for
relatively static data (Vattam list rarely changes). If the list grew very large or changed
frequently, a dedicated API route would be warranted.

### Edit tool can leave duplicate content on partial `old_string` matches

**Problem:** When the `old_string` in an `Edit` tool call partially overlaps with the
replacement content, the tool can produce files with the new content inserted AND the old
content remaining — resulting in duplicate function definitions and TypeScript errors.

**Lesson:** For large block replacements (whole functions, whole page components), prefer
`Write` (full file rewrite) over `Edit`. After any `Edit` that replaces a large block,
verify the file length is reasonable — a doubled file is the tell.

### Next.js error boundary catches `NEXT_REDIRECT` — blank page instead of redirect

**Problem:** Added `src/app/error.tsx` (root error boundary). `redirect()` from `next/navigation`
throws a `NEXT_REDIRECT` pseudo-error internally. The error boundary caught it and rendered
the error UI instead of executing the redirect — causing a blank page.

**Symptom:** `/people/[id]` showed blank when a user visited their own profile, because
`redirect("/profile")` was being intercepted by the error boundary.

**Fix:** Removed the `redirect()` for self-profile — instead the page renders normally for
all visitors including self, with Follow/Connect/Message buttons hidden via `id !== userId`.
This is also better UX: users can preview their own public profile.

**Rule:** Never rely on `redirect()` inside a route that has an error boundary ancestor.
Either avoid the redirect pattern, or ensure the error boundary re-throws `NEXT_REDIRECT`.

### Post bodies are stored as HTML — strip tags before plain-text previews

**Problem:** TipTap stores rich text as HTML (`<p>`, `<strong>`, `<em>` etc). The search
typeahead was slicing `post.body` directly and displaying raw HTML tags in the dropdown.

**Fix:** Strip tags with `body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()` before
any plain-text preview. `PostCard` and `PostBody` already handle HTML rendering correctly
via `HTML_RE` detection and `sanitizePostHtml` — the issue was only in preview/snippet contexts.

**Rule:** Never slice `post.body` directly for display. Always strip HTML first, or use
the `PostBody` component which handles both HTML and plain-text paths.

### `src/lib/auth-session.ts` — shared session creation utility

Email sign-in and email verification callback both need to create an Auth.js session
after Supabase validates the credential. Extracted into `createAuthSession(email)`:
1. Finds or creates `authjs_users` row by email
2. Auto-follows admin if not already following
3. Inserts into `authjs_sessions` (30-day expiry)
4. Sets `__Secure-authjs.session-token` (prod) or `authjs.session-token` (dev) cookie

Used by: `src/app/auth/actions.ts` (`signInWithEmail`) and `src/app/auth/callback/route.ts`.

**Problem:** Fixed-width search input in a 52px navbar leaves very little space on 375px screens.
**Solution:** Search icon expands to a full-width overlay covering the entire navbar (absolute
positioned, `z-index: 20`), with a ✕ close button. `k-search-wrap` is set to `position: static`
on mobile so the absolute form anchors to `k-navbar-inner`, not the 34px wrap element.

### `allowDangerousEmailAccountLinking` can silently merge unrelated accounts

**Problem:** Auth.js's `allowDangerousEmailAccountLinking: true` merges any incoming OAuth
account into an existing `authjs_users` row that shares the same email — or, critically,
if a stale `authjs_accounts` row exists with the same `providerAccountId`, Auth.js trusts
that link without verifying email. During alpha testing, `kaenmai.admin@gmail.com`'s Google
`providerAccountId` was associated with Kishore's `authjs_users` row from early testing.
Every subsequent login from that Google account resolved to Kishore's session.

**Why `allowDangerousEmailAccountLinking` is still needed:** Same person using Google AND
LinkedIn should land on one profile, not two isolated ones. The flag enables this.

**Fix:** Keep `allowDangerousEmailAccountLinking: true` but add a strict check in the
`signIn` callback: when an incoming `providerAccountId` is already linked to an existing
user, verify that user's email exactly matches the incoming email. Block if they differ.
See `src/auth.ts` `signIn` callback.

**DB fix:** Manually delete the wrongly-linked `authjs_accounts` row via
`supabase db query --linked`. Always verify `authjs_accounts` rows after any testing
with multiple accounts on the same device.

### Auth.js v5 beta.32 + database strategy: Credentials provider does not persist sessions

**Problem:** With `strategy: "database"`, the Credentials provider's `authorize()` function
runs correctly and returns a user object — but Auth.js never calls `adapter.createSession()`.
The session is not written to `authjs_sessions` and no cookie is set. The user gets
redirected to `/feed`, `auth()` finds no session token, and redirects back to `/login`.

**Root cause:** Known limitation of Auth.js v5 beta — Credentials + database sessions is
not fully implemented in beta.32.

**Solution:** Bypass the Credentials provider entirely. In `signInWithEmail` (server action):
1. Validate the password via `supabase.auth.signInWithPassword()` — Supabase owns the password hashes
2. Look up (or create) the `authjs_users` row by email using the service role client
3. Insert a row directly into `authjs_sessions` (30-day expiry)
4. Set the session cookie manually via `next/headers cookies()`
5. Redirect to `/feed`

This replicates exactly what Auth.js does for OAuth internally.
See `src/app/auth/actions.ts` `signInWithEmail`.

### Auth.js session cookie has different names in dev vs production

**Problem:** Auth.js uses `authjs.session-token` in development but
`__Secure-authjs.session-token` in production (HTTPS). The `__Secure-` prefix is required
by the browser spec for cookies transmitted only over HTTPS. Setting the wrong cookie name
means `auth()` finds nothing and returns `null`, even though the session exists in the DB.

**Symptom:** Email sign-in appeared to work (session created in DB, cookie set) but every
page still redirected to `/login`.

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

**Implication:** `profiles.id` matches `authjs_users.id`, NOT `auth.users.id`. These are
different UUIDs for the same person. Never use the Supabase Auth user ID (`auth.users.id`)
as a profile key — only use the Auth.js ID.

**Why two systems exist:** OAuth was added first via Auth.js. Email/password was added later
via Supabase Auth (for the verification email flow). The unification approach above keeps
Supabase Auth as the password validator while Auth.js manages all sessions.

### `useSearchParams()` requires Suspense boundary for static prerender

**Problem:** Next.js App Router statically prerenders pages at build time. Any page using
`useSearchParams()` can't be prerendered because search params are only available at request
time. Without a Suspense boundary, Next.js fails the build with a prerender error.

**Fix:** Wrap the component using `useSearchParams()` in a `<Suspense>` boundary. The
default export is a thin shell; the actual component is `PageInner`:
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

---

## Feature plan

### V1 — Completed

- **Identity:** Auth.js (NextAuth v5) — Google OAuth + LinkedIn OIDC on own domain, account linking with strict email verification
- **Email/password:** Supabase Auth validates password; Auth.js session created manually via `src/lib/auth-session.ts`; email verification via Gmail SMTP; callback creates Auth.js session on verification
- **Profile:** photo (uploadable), headline, location, bio, affiliations, skills/interests; "View public profile" link on profile page
- **Discovery:** `/discovery` — Vattam browser (interest circles) → people within each Vattam ranked by affiliation overlap
- **Vattams:** curated interest circles with join/leave/edit, can_help_with tags, availability signals
- **Social graph:** follow / connect with network limits (150 connections, 1,000 follows)
- **Content:** rich text posts (TipTap) with optional Vattam tag, comments, typed reactions, feed with personalised greeting; edit and delete own posts on both feed and post detail page
- **Notifications:** polling via `/api/notifications/count` every 20s
- **Messaging:** polling via `/api/messages` every 5s while a conversation is open; admin always pinned in messages panel
- **Search:** navbar typeahead + `/search` page with Vattams / People / Posts / Orgs sections; HTML stripped from post previews
- **Mobile:** full responsive layout — bottom tab bar, search takeover, safe-area handling; icon sizes matched between top and bottom nav
- **Public sharing:** `/p/[id]` unauthenticated post view with share button, OG tags, join banner
- **Alpha gate:** `KAENMAI_INVITE_EMAILS` env var; all new users auto-follow admin; admin open messaging without connection
- **Error boundary:** root `src/app/error.tsx` surfaces crashes instead of blank pages

### Later phases

- Vattam-scoped feeds (posts filtered by Vattam)
- Vattam progress tracking / visual circle map
- User-suggested Vattams (moderated approval flow)
- Communities (create, join, community feed, moderation)
- Groups, events, jobs, creator profiles
- Recommendation engine
- AI-powered search and community assistant
- Mobile app (React Native + Expo)
- Multi-region infrastructure

### The longer-term direction

Beyond "posts and likes," the defensible product is a **knowledge graph** over
who people are, what they know, what they want to learn, and who they should
meet — feeding a **matching engine** for mentors, jobs, and co-founders. This
is where Kaenmai diverges from being "another social network."

### Public sharing: separate route vs ungating existing page
**Decision:** Created `/p/[id]` as a new public route rather than making `/feed/[id]` conditionally render based on auth state.
**Why:** Keeping the two concerns separate avoids conditional logic branching throughout the existing page (reaction bar, comment composer, delete button all depend on auth). The public page is a clean read-only view; the authenticated page retains full interactivity. No shared component needed beyond the post body renderer.
**`getPublicPost()` vs `getPost()`:** A separate query function omits the `my_reaction` sub-query entirely — no need to handle a nullable userId in the existing query. Clean separation at the data layer too.

### Share button: client component in a server component file
**Problem:** `post-card.tsx` is a Server Component (no `"use client"`). The share button needs `navigator.clipboard` (browser API) and `useState` for the "Copied!" feedback.
**Solution:** Extract as `share-button.tsx` — a minimal `"use client"` component. The server component imports and renders it. This follows the same pattern as `ReactionBar`, `DeletePostButton` etc. — the card is server-rendered, interactive islands are client components.

---

## Deployment

- **App:** Next.js on Vercel
- **Data / Storage:** Supabase (Postgres + Storage)
- **Auth (OAuth):** Auth.js v5 — Google + LinkedIn, sessions in Supabase Postgres via Prisma
- **Auth (email/password):** Password validated via Supabase Auth; Auth.js session created manually (see `signInWithEmail` in `src/app/auth/actions.ts`); verification email via Gmail SMTP
- **Email verification:** Supabase Auth sends the link → user clicks → `/auth/callback` verifies token
- **OAuth redirect URIs:** `kaenmai.vercel.app/api/auth/callback/google` and `.../linkedin`
- **Avatar storage:** Supabase Storage `avatars` bucket (public), uploaded via `/api/profile/avatar`
- **CDN / WAF:** Cloudflare added in Stage 2, in front of Vercel

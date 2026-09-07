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
| `GET /api/conversations` | Conversation list with current `has_unread` state (refreshed when badge changes) |
| `GET /api/mentions?q=` | Mention autocomplete — returns accepted connections only |
| `GET /api/search/typeahead?q=` | Navbar search dropdown |
| `GET /api/search/org-members?org_id=` | Org member expansion in search results |
| `GET /api/organizations/search?q=&kind=` | Affiliation autocomplete |
| `POST /api/profile/avatar` | Avatar image upload → Supabase Storage |
| `POST /api/push/subscribe` | Store this device's Web Push subscription |
| `POST /api/push/unsubscribe` | Remove this device's Web Push subscription |
| `POST /api/push/dispatch` | Send a push for a new notification — invoked by a Postgres trigger via `pg_net`, not the browser; guarded by a shared secret |

The browser's Web Push subscription talks to the *browser's own push service*
(`fcm.googleapis.com` / `web.push.apple.com`), never to `supabase.co` — so push
does not break the no-browser→Supabase rule. The only new browser→server call is
`POST /api/push/subscribe`, on the app's own domain.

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

> For the **foreign-key map (ER diagram)** and the **PostgREST embed cheat-sheet**
> (relationship names per FK — the mechanics this section's prose omits), see
> [`docs/data-model.md`](./docs/data-model.md). The generated `src/lib/database.types.ts`
> is the enforced source of truth for columns/FK names; this section is for *meaning*.

Full entity chain:
`authjs_users → profiles → affiliations → organizations → follows → connection_requests → posts → comments → reactions → conversations → messages → notifications → vattams → vattam_members → profile_skills`

### Auth.js session tables (managed by Prisma)

- **authjs_users** — Auth.js user identity (id = UUID, email, name, image). 1:1 with `profiles`.
- **authjs_accounts** — linked OAuth providers per user (Google, LinkedIn). Multiple accounts per user supported for account linking.
- **authjs_sessions** — active browser sessions with expiry.
- **authjs_verification_tokens** — tokens for email verification / password reset.

### Core entities

- **profiles** — 1:1 with `authjs_users`. Display name, headline, avatar, location, bio,
  verification status. `id` is `text` (matches Auth.js UUID). Auto-created by the Auth.js
  `session` callback on first login. Additional columns:
  - `account_status text` — `'active'` (default), `'deletion_pending'`, or `'suspended'`
    (admin-set; suspended users are blocked from the app via `guardDeletionPending` and
    hidden from everyone else — feed/discovery/search RPCs filter `account_status = 'active'`,
    and the profile page, `@`-mentions, connections/following lists, messaging
    (conversation list/thread, send, start), and individual post/comment views
    (`getPost`/`getPublicPost` 404, `getComments` drops them) all exclude suspended users.
    A suspended user can still see their own posts.)
  - `deletion_requested_at`, `scheduled_deletion_at` — soft-delete timestamps (30-day grace period)
  - `age_verified_at timestamptz` — timestamp of 18+ checkbox confirmation at `/onboarding/age`
  - `onboarded_at timestamptz` — set when the user dismisses the first-run welcome
    step ("I'll do this later" at `/onboarding/welcome`); once set, the step never
    shows again (adding an affiliation also permanently clears the step)
  - `profile_visibility text` — `'public'` (default) or `'connections_only'` (hides bio/skills/Vattams from non-connections)
  - `notify_interactions`, `notify_kalam`, `notify_network boolean` — notification
    preference toggles (default true), one per category. Enforced at delivery.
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
  `removed_at / removed_by / removed_reason` — admin soft-delete (moderation); all read
  paths filter `removed_at is null`. (Author self-delete remains a hard delete.)
- **comments** — replies to posts (HTML via TipTap, supports `@` mentions). Sanitized the same way as posts.
  Same `removed_at / removed_by / removed_reason` admin soft-delete as posts.
- **reactions** — typed reactions on posts: like / celebrate / insightful / support.
- **post_topics** — which curated topic(s) a post was tagged with via `##topic`, plus the
  parent Vattam. `(post_id, vattam_id, topic)` PK. A `##topic` tag also writes the parent's
  `post_vattams` row (done in `createPost`), so the post enters that Vattam's Kalam with no RPC
  change; `post_topics` records the specific topic for display and future matching. Service-role
  writes; RLS world-read, author-gated write, `revoke ... from anon, authenticated`.
- **conversations** — one row per accepted-connection pair (canonical order enforced by trigger).
- **messages** — 1:1 direct messages within a conversation.
- **notifications** — per-profile activity feed. Types: `follow`, `connection_request`,
  `connection_accepted`, `post_reaction`, `post_comment`, `direct_message`, `post_mention`,
  `kalam_match`, `affiliation_joined`. `direct_message` notifications store the **message id**
  in `entity_id` (not conversation id); resolving to conversation requires a join through
  `messages`. `post_mention`
  and `kalam_match` store the post id; `affiliation_joined` stores the joiner in `actor_id`
  (routed to `/people/{actor}`, not by entity).
- **vattams** — curated interest circles (app-owner seeded, not user-created). Fields: `name`,
  `slug` (unique), `description`, `emoji`, `disclaimer`, `topics text[]`. Ten circles: Entrepreneurship,
  Technology, Career, Leadership, Philosophy, Science, Arts, Books, Sports, Culture. `topics` is the
  curated set of covered topics per circle (e.g. Entrepreneurship → Startups, Founders, SaaS, …),
  shown as chips on the detail page and tagged in posts via `##topic`. `disclaimer text` is
  nullable — an optional advice caveat shown as fine print on the Vattam detail page only
  (populated for Entrepreneurship and Sports; see the decisions log).
- **vattam_members** — a user's membership in a Vattam. `can_help_with text[]` (free-form tags),
  `availability text[]` (CHECK: subset of `{questions, mentorship, coffee_chat}`),
  `here_to_learn boolean` (derived — set true when `want_to_learn` is non-empty),
  `want_to_learn text` (free-form: what the member wants to learn in this Vattam).
  Unique on `(profile_id, vattam_id)`. Upsert pattern: joining again updates availability without duplication.
- **profile_skills** — 1:1 extension of profiles. `skills text[]` and `interests text[]`,
  both free-form comma-split on the client. Omitted if empty (no row created until first save).
- **blocks** — `(blocker_id, blocked_id)` unique pair. Bidirectional enforcement: both parties
  excluded from each other's feed, discovery, Vattam lists, and messaging.
- **reports** — user-submitted content/user reports. `target_type` (`post`/`comment`/`user`),
  `target_id`, `reason` (spam/harassment/misinformation/inappropriate/other), `details` free-text,
  `status` (`pending`/`reviewed`/`actioned`/`dismissed`). Admin dashboard at `/admin`.
- **push_subscriptions** — one row per device per user for Web Push. `(profile_id text,
  endpoint text unique, p256dh, auth, user_agent)`. Written/read server-side only via the
  service role; RLS denies all direct access. Dead endpoints (404/410 from the push service)
  are pruned on send.
- **app_config** — server-side runtime key/value config (`push_dispatch_url`,
  `push_dispatch_secret`). Seeded out-of-band (not in a migration) so the secret is never in
  git. Read only by the `dispatch_push_notification` trigger. RLS denies all direct access.
- **invites** — the Alpha allowlist backing the invite gate, managed from `/admin`.
  `(email text unique, added_by, created_at)`. Empty table = open access; non-empty
  restricts sign-in/sign-up to listed emails (case-insensitive). Read by `isInvited`
  via the service role; RLS denies all direct access. Replaced the old
  `KAENMAI_INVITE_EMAILS` env var.
- **moderation_actions** — append-only audit log of moderator actions. `(id, actor_id text,
  action text, target_type text, target_id text, report_id uuid null, detail text null,
  created_at)`. `action` ∈ report_reviewed/actioned/dismissed · post_removed/restored ·
  comment_removed/restored · user_suspended/unsuspended · invite_added/removed. Written by
  every admin action via `logModerationAction` (best-effort, fail-open); surfaced as a
  per-report history trail on `/admin`, matched by `report_id` OR by `(target_type,
  target_id)`. The trail's newest-first order also drives the reversible action buttons
  (Remove↔Restore, Suspend↔Unsuspend). Service-role only; RLS denies all direct access.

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
| `mark_notifications_read` | `(p_user_id, p_exclude_type?)` | Mark unread notifications read, optionally excluding a type (bell excludes `direct_message`) |
| `mark_conversation_read` | `(p_user_id, p_conversation_id)` | Mark all unread direct_message notifications for a specific conversation read |
| `mark_post_notifications_read` | `(p_user_id, p_post_id)` | Mark the user's unread post_reaction/comment/mention notifications for a post read (comment-typed rows resolved via the comments→post join). Called on post open so the app-icon badge clears. |
| `search_people` | `(p_user_id, query, sort, org_type, org_name)` | Affiliation-gated people search |
| `search_posts` | `(p_user_id, query)` | Tiered post search (own → connections → peers) |
| `search_orgs` | `(p_user_id, query)` | Org search with peer member count |
| `search_org_members` | `(p_user_id, org_id, limit, offset)` | Paginated org member list |
| `vattam_people` | `(p_vattam_id, p_user_id)` | Vattam members ranked by affiliation overlap; returns `shared_org_names`, `shared_vattam_names`, `here_to_learn`, `want_to_learn` |
| `vattam_member_counts` | `()` | Member count per vattam |
| `vattam_feed` | `(p_user_id, p_vattam_id)` | The Kalam surface — posts tagged to a Vattam, **hard-gated to authors the caller shares ≥1 affiliation with**, scored by reciprocal intent (Ask↔can-help, Offer↔wants-learn), ordered match → shared-count → recency |
| `kalam_match_recipients` | `(p_author_id, p_vattam_id, p_intent, p_limit)` | Who to notify for a new Kalam Ask/Offer — affiliated members with the reciprocal intent, ranked by shared-affiliation count, capped at p_limit |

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
- Mention nodes: `k-mention` (teal, in editor), `k-mention-link` (teal, in rendered output)
- Vattam tag nodes: `k-vattam-tag` (purple, in editor), `k-vattam-tag-link` (purple, in rendered output)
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

### Loading skeletons (navigation feedback)

In standalone PWA mode there is no browser chrome, so a page navigation gave no
visual feedback while the destination loaded. Each authenticated route has a
`loading.tsx` that renders a shared `<PageSkeleton>` (`src/components/page-skeleton.tsx`)
via React Suspense while the route's server component fetches.

- The skeleton is **pure static markup** (no data fetch, so it can't itself
  suspend). It reproduces the real navbar/bottom-nav chrome — actual logo
  (marked `priority` so it doesn't re-flash) and SVG icons — so only the content
  area reads as loading; the frame is identical to the loaded page.
- The **profile avatar** is cached in `localStorage` on every real navbar render
  (`AvatarCacheWriter`) and read back by the skeleton (`CachedAvatar`), so it
  stays visible across navigations instead of flashing to a blank circle. Falls
  back to the shimmer placeholder only on the first-ever load (nothing cached) or
  when `localStorage` is unavailable; self-refreshes when the avatar changes.
  Unread counts remain placeholders (they need live data).
- Shimmer via `.k-skeleton`; disabled under `prefers-reduced-motion`.
- Not added to static/fast pages (landing, login, legal). Next may also skip the
  skeleton for prefetched routes (instant navigation) — expected.
- **In-page (search-params-only) switches do NOT trigger `loading.tsx`** — the feed's
  Kaenmai / My Posts switcher navigates to `/feed?view=me`, the same segment, so no
  route-level skeleton shows while the server re-queries. Instead, `FeedPostsArea`
  (`src/features/posts/components/feed-posts-area.tsx`) dims + `inert`s the posts region
  on click (old posts stay visible as context — product decision over placeholder cards)
  until the server render with the new `view` arrives; the `PostComposer` sits outside
  the wrapper so it never dims. See the decisions-log entry of 7 Sep 2026.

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

## PWA & Web Push notifications

Kaenmai is an installable PWA and sends push notifications to the phone lock/home
screen (someone messaged, mentioned, reacted, commented, followed, or connected).
It complements the existing polling — polling keeps in-app badges live; push covers
the app-closed case.

### Installability (Layer 1)
- `public/favicon/site.webmanifest` — `display: standalone`, `start_url: /feed`,
  navy `theme_color`, `any` + `maskable` icon variants (Android adaptive icons crop
  non-maskable icons).
- `public/sw.js` — a service worker that caches **nothing** (no `fetch` handler). It
  exists only to make the site installable (iOS requires a registered SW) and to host
  the push handlers. Because it caches nothing, it cannot serve stale pages.
- Registered via a feature-detected client component in the root layout;
  `appleWebApp` metadata enables standalone iOS launch.
- **iOS requires "Add to Home Screen"** before push works (iOS 16.4+). Android does not.

### Web Push send path (Layer 2 — "Option C")
Notifications are created by seven paths (six DB triggers + the `post_mention` server
action). Rather than duplicate recipient logic into all seven, a single
`AFTER INSERT ON notifications` trigger (`dispatch_push_notification`) — the one place
all types converge — calls `POST /api/push/dispatch` via **`pg_net`** (async, so a push
failure never slows or rolls back the triggering action). The route verifies the shared
secret, loads the recipient's subscriptions, and sends with the **`web-push`** library
(VAPID + RFC 8291 payload encryption). Dead endpoints (404/410) are pruned.

```
event → existing path inserts notifications row
   → AFTER INSERT trigger (pg_net, async) → POST /api/push/dispatch {notification_id}
   → verify secret, load row + subscriptions → web-push → FCM / Apple → phone
   → sw.js push handler shows it; notificationclick focuses/opens the target URL
```

- **Opt-in** is per-device in Profile → Privacy & data (user gesture; feature-detected;
  supports enabling and turning off).
- **`web-push@3.6.7`** is pinned. Justified per the dependency rule: VAPID signing +
  payload encryption is security-sensitive crypto, not something to hand-roll (contrast
  the custom `sanitize.ts`, which correctly is hand-rolled because it is *not* crypto).
- **Activation** (runbook in `docs/pwa-push-plan.md`): generate VAPID keys, set five
  Vercel env vars, apply the migrations, and seed `app_config`. Inert until all four done.

### App-icon badge (Layer 3)
The badge always reflects the true unread total (bell + messages) from
`/api/notifications/count`:
- The bell (present in the navbar app-wide) syncs the badge on mount and every poll.
- The SW clears the badge on notification tap; the app then re-syncs on load.
- Opening a post marks that post's bell notifications read (`mark_post_notifications_read`),
  and opening a conversation marks its messages read — so the badge drops to the correct
  remaining count. iOS badge reliability is confirmed on-device; Android launcher badges
  are OEM-dependent (best-effort).

### Notification preferences (delivery-gated)

Users control what they're notified about via three curated categories (Profile →
Privacy & data, defaults all on), chosen for the fewest toggles that map to real
mental buckets (lean/Apple "decide for the user" — good defaults over a big panel):
- **Direct interactions** — mentions, messages, reactions, comments, connections.
- **Kalam opportunities** — `kalam_match`.
- **Network effect** — `affiliation_joined` (someone you share an affiliation with joins).

Backed by `notify_interactions` / `notify_kalam` / `notify_network` booleans on
profiles. **Enforced at delivery, not creation:** the 6 notification triggers are
untouched; the bell list/count and push dispatch filter by prefs
(`src/lib/notification-prefs.ts` `CATEGORY_OF` map). Muted rows still exist, so
re-enabling a category restores its history.

The **network-effect** notification is the retention half of cold-start: it fires
from `addAffiliation` — when a user first affiliates with an org, existing active
co-affiliates are notified (capped, first-affiliation-only to avoid re-spam).

### Product metrics (privacy-by-design analytics)

The `/admin` dashboard shows product metrics — but there is **no analytics tool, no
events table, no cookies, and no per-user tracking**. `getProductMetrics()`
(`src/features/admin/metrics.ts`) computes **aggregate row counts from data already
stored** (users, % with an affiliation / who posted / in a Vattam, posts & Kalam
posts this week, connections, follows, top Vattams). Because it introduces no new
data collection and exposes only counts (never individuals), it carries no
additional compliance surface and needs no consent banner.

**Deliberate limitation:** retention ("did this user return?") and per-user funnels
require following an individual over time, which the no-user-tracking posture rules
out. These metrics measure *adoption and volume/trend*, not per-user behaviour — a
conscious trade-off favouring the low-compliance stance.

---

## Kalam — Vattam feeds (intent-driven, affiliation-gated)

Each Vattam has a **Kalam** (Tamil களம், "field / gathering ground") — the
posts surface within a circle. It is deliberately **not** a Facebook-group wall.
The design keeps Kaenmai's primitive (a shared past) load-bearing:

- **People stay primary.** `/discovery/[slug]` shows members ranked by affiliation
  overlap at the top; the Kalam sits below as a secondary section.
- **Typed posts — the Kalam is intent-only.** A post carries an optional `intent`
  (`ask` / `offer` / `share`, nullable column on `posts`). The composer shows the
  selector only once a Vattam is `#`-tagged. **Only intent-typed posts appear in the
  Kalam** (`vattam_feed` filters `intent is not null`, incl. the caller's own) — a
  plain/legacy tagged post (`intent = null`) is ordinary feed content that carries a
  Vattam tag, not a Kalam post. This keeps the surface coherent with its header
  ("asks, offers & shares") and with the slice-8 T1 gate: since only T1 authors can
  create intent posts, only confirmed people ever appear in a Kalam.
- **Hard affiliation gate.** Within the intent-typed set, `vattam_feed(p_user_id,
  p_vattam_id)` returns posts only from authors the caller shares ≥1 organization with
  (plus the caller's own). No shared past → not shown.
- **Reciprocal intent ranking, within the gated set.** An `ask` scores higher for
  callers who can help there (mentorship availability / non-empty `can_help_with`);
  an `offer` scores higher for callers who want to learn there (`here_to_learn` /
  `want_to_learn`). Order: match_score → shared-affiliation count → recency (tiebreak
  only). No engagement/recency-first ranking.
- **Intent posts show in both places; plain tagged posts only in the main feed.** An
  intent-typed Kalam post also flows to the author's main feed via the `#Vattam` tag
  (`feed()` returns `intent` so `PostCard` shows the chip there too). A plain tagged
  post appears in the main feed only — never in the Kalam.
- **`##topic` tags feed the Kalam only when the post is intent-typed.** A `##Topic` tag
  resolves to its parent Vattam and writes that parent's `post_vattams` row; `feed()`
  and the Kalam surface it as usual, but it reaches the *Kalam* only if the post also
  carries an intent (same intent-only rule). `post_topics` records the topic regardless.
  See the "`##topic` tagging" decisions-log entry.
- **Framing.** `KalamPostCard` leads with the author's affiliation context
  ("You both share SAP · …") + intent chip, so reading a post is also discovering
  a person. An empty Kalam is fine by design — the people surface carries the page.
- **Match notifications.** When an Ask/Offer is posted, `createPost` calls
  `kalam_match_recipients` per tagged Vattam and inserts `kalam_match` notifications
  for the top-N (default 5) affiliated members with the reciprocal intent
  (Ask→helpers, Offer→learners). Share posts notify no one; @mentioned people are
  excluded to avoid double-pinging. Delivered via the existing bell + push pipeline.
  The affiliation gate + cap keep volume low and relevance high (no notification spam).

Key files: `vattam_feed` RPC (`supabase/migrations/20260831110000_vattam_feed.sql`),
`getVattamFeed` (`src/features/vattam/queries.ts`), `KalamPostCard`, the composer
intent selector (`src/features/posts/post-composer.tsx` + `createPost`).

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

### Vertical slicing with components in feature subdirectories
**Decision:** To maintain the "feature module" pattern, components used exclusively by a feature should live in `src/features/<feature>/components/`. This prevents the global `src/components` from becoming cluttered and makes the feature truly self-contained and easier to move or delete.

### Module resolution and path strictness
**Problem:** During the implementation of the Admin Vattam management, an import error occurred because of an incorrect relative path (`../vattamActions` instead of `./vattamActions`).
**Lesson:** Next.js and Turbopack are strict about module resolution. When organizing features into nested subdirectories (like `src/features/<feature>/components/`), always carefully verify the relative path of imports for sibling files or files in the feature's root directory.

### Server Actions and Client Component data refresh
**Decision:** To keep the implementation simple for the Admin UI, `window.location.reload()` was used after successful `create` or `update` operations in a Server Action. While a more elegant solution would be using `useOptimistic` or manual client-side state updates, a page reload ensures the authoritative data from the server is always reflected in the UI, especially when multiple users might be managing the same data.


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

### `direct_message` notifications store message id, not conversation id

**Problem:** The `notify_on_message` DB trigger inserts `entity_id = new.id` (the message id),
not the conversation id. The unread detection query was filtering `entity_id IN (convIds)` —
never matching because message ids ≠ conversation ids. `has_unread` was always false.

**Fix:** Two-step query: fetch unread `entity_id`s from notifications, then look up their
`conversation_id` via a second `messages` query. A `messages!inner` PostgREST embedded join
was attempted first but silently returned no rows with the service role key — explicitly
querying the `messages` table works reliably.

**Rule:** When `entity_id` stores a foreign key to a non-conversation table, always resolve
via an explicit query rather than assuming PostgREST embedded joins work with the service role.

### Unread message badge cleared too eagerly by `markAllRead`

**Problem:** `markAllRead` was called when the messages panel was opened, marking all
notifications read including `direct_message` ones. By the time `/messages` rendered
server-side, `has_unread` was already false everywhere.

**Fix:** Split into two functions:
- `markAllRead` now excludes `direct_message` type (bell only marks non-message notifications)
- `markConversationRead(conversationId)` marks only that conversation's message notifications

`mark_notifications_read` RPC gained an optional `p_exclude_type text` parameter.
A new `mark_conversation_read(p_user_id, p_conversation_id)` RPC was added.

**Rule:** Notification marking must be scoped to the surface that triggered it. A bell click
should not clear message notifications; opening a conversation should.

### Server actions cannot be awaited directly inside server component bodies (React error #441)

**Problem:** Calling a `"use server"` action directly with `await` inside a server component
body (e.g. inside `Promise.all`) triggers React error #441: "An async function was passed to
a Server Component event handler." Server actions are designed to be invoked from forms or
client components, not awaited inline in server component render logic.

**Fix:** Extract the operation into a plain async query function (no `"use server"` directive)
that calls the RPC directly using the Supabase client. Server components can await regular
async functions freely.

**Example:** `markConversationReadQuery(conversationId, userId)` in `messaging/queries.ts`
replaces a server action call on the `/messages/[id]` page.

### TipTap `onUpdate` is required for reactive state — `editor.getHTML()` at render time is stale

**Problem:** In two places (PostComposer, CommentComposer), button disabled state was computed
as `!editor?.getText().trim()` directly in JSX. This evaluates at render time; since TipTap
mutations don't trigger React re-renders, the button stays disabled even after typing.

**Fix:** Add `useState` + `onUpdate({ editor }) { setState(editor.getHTML()) }` so every
keystroke triggers a re-render. Use the state value for disabled checks and hidden inputs,
not the editor instance directly.

**Rule:** Never read editor content directly in JSX render. Always mirror it into React state
via `onUpdate`.

### Two Mention extension instances for `@` and `#` — different `name` required

**Problem:** TipTap's Mention extension can be configured with a custom `char` trigger, but
if two instances share the same extension name (`"mention"`), they conflict and only one
suggestion fires.

**Fix:** `Mention.extend({ name: "vattam-tag" }).configure({ ... })` for the `#` trigger.
Different `name` → different node type → separate schema node, separate serialisation,
separate suggestion lifecycle. Both coexist cleanly.

**Serialisation:** TipTap serialises mention nodes as `<span data-type="<name>" data-id="..." data-label="...">`.
Attribute order in the rendered HTML varies — regex extraction must check for `data-type` and
`data-id` independently, not in a fixed-order pattern.

### Extracting mention/vattam-tag IDs from HTML — attribute order varies

**Problem:** `data-id="..."` and `data-type="vattam-tag"` may appear in any order in the
serialised `<span>` tag depending on TipTap version. A regex like
`/data-type="vattam-tag"[^>]*data-id="..."/` fails when `data-id` comes first.

**Fix:** Scan all `<span>` opening tags, check if the full `attrs` string contains
`data-type="vattam-tag"`, then extract `data-id` separately with its own regex. Works
regardless of attribute order.

### `#` Vattam tagging scoped to joined Vattams only

**Decision:** The `#` dropdown in the post composer and edit form only shows Vattams the
author has joined — not all Vattams. A post tagged to a Vattam the author isn't part of
would be confusing (appearing in a circle they don't belong to) and potentially spammy.

**Implementation:** `buildVattamSuggestion` accepts a `VattamItem[]` array (not fetched —
passed as prop from the server component that already has both full and joined Vattam lists).
The composer filters `allVattams` to `myVattamIds` before passing to the suggestion builder.

### Vattam tagging mandatory on post creation and editing

**Decision:** A post without a Vattam tag has no context for discovery — it won't surface in
any Vattam feed and gives readers no signal about relevance. Making it mandatory forces useful
tagging and keeps the feed structured.

**UX:** The submit/save button stays disabled until at least one `#Vattam` is present.
A persistent hint below the editor reads "Type # to tag a Vattam — required before posting"
and turns teal with the Vattam name once satisfied.

### `@` mentions scoped to accepted connections only

**Decision:** Mentioning someone notifies them. Allowing mentions of anyone (all affiliations,
all Vattam members) would enable spammy unsolicited notifications from strangers.

**Implementation:** `/api/mentions?q=` queries `connection_requests` where `status = 'accepted'`
and the current user is either requester or addressee. The suggestion fires only for this
set — typically small and personally meaningful.

### Post menu consolidation: three-dot ··· replaces scattered buttons

**Decision:** Edit and Delete were top-right buttons; Share was bottom-right. This fragmented
the affordances and cluttered the card for viewers (Share was visible to everyone).

**Fix:** Single `···` button (owner-only) opens a dropdown with Edit / Copy link / Delete.
Comment link stays alone at the bottom for all users — it's the primary social action.

**`PostMenu` is a single client component** that owns the dropdown state, the inline edit
form (with TipTap + `@` + `#`), and the delete flow. `PostCard` is a server component
with `PostMenu` as a client island.

### `renderMentions` extracted to `lib/sanitize.ts`

Both `post-card.tsx` and `feed/[id]/page.tsx` (for comment rendering) needed to turn
`<span data-mention ...>` and `<span data-type="vattam-tag" ...>` nodes into clickable links.
Extracted `renderMentions(html)` to `src/lib/sanitize.ts` — co-located with `sanitizePostHtml`
since both operate on post HTML. Always run `renderMentions(sanitizePostHtml(body))` together.

### `@testing-library/dom` dehoisted by npm — required explicit declaration

**Problem:** After installing `tippy.js` via `--legacy-peer-deps`, npm rehoisted packages and
`@testing-library/dom` (a transitive dep of `@testing-library/jest-dom`) was no longer
available to Vitest. All 21 test files failed with "Cannot find package @testing-library/dom".

**Fix:** Added `@testing-library/dom` as an explicit `devDependency`. Transitive dependencies
must not be relied upon — declare everything you use directly.

### tsconfig.json must exclude test files and vitest config for Vercel builds

**Problem:** Vercel runs `npm ci` (prod deps only) then `tsc` over all files. Test files import
`vitest` and `@testing-library/react` — devDependencies absent in the prod install — causing
TS2307 errors that fail the build. Similarly `vitest.config.ts` imports `vitest/config` which
is absent.

**Fix:**
- `tsconfig.json` `exclude`: added `src/__tests__` and `vitest.config.ts` and `vitest.setup.ts`
- `tsconfig.test.json`: extends main tsconfig but re-includes `__tests__` and vitest files
- `vitest.config.ts`: points `vite-tsconfig-paths` at `tsconfig.test.json` so path aliases
  still resolve in tests

**Rule:** The build tsconfig and the test tsconfig must be kept separate when devDependencies
are imported in test files.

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

### Collecting DOB for age verification is unnecessary and adds GDPR burden

**Problem:** Storing date of birth creates a sensitive personal data obligation under GDPR —
it must be listed in the Privacy Policy, included in data exports, and deleted on account
removal. For a platform where age is self-declared anyway (no third-party verification), DOB
gives no additional security over a checkbox.

**Decision:** Replaced the DOB date-picker with a single checkbox: "I confirm I am 18 or
older." Only `age_verified_at timestamptz` is stored — the timestamp of the confirmation.
No personal data, same legal standing (self-declaration), less friction at onboarding.

**Rule:** Only collect personal data you have a specific, current use for. If the only purpose
is "verify they're 18", a checkbox achieves the same legal outcome without storing sensitive data.

### `proxy.ts` vs `middleware.ts` — Next.js only accepts one

**Problem:** Added `src/middleware.ts` to redirect `deletion_pending` users, but the repo
already had `src/proxy.ts` (a Vercel-specific middleware convention). Next.js treats both as
middleware entry points and throws a build error when both exist.

**Constraint:** Edge Runtime (middleware) cannot use Supabase or Prisma — no database access
available. This rules out middleware-based auth guards entirely.

**Fix:** Deleted `middleware.ts`. Implemented deletion/age/block guards as plain async functions
(`guardDeletionPending`, `guardAgeVerification`) called in each protected server component
after `auth()`. Same effect, no Edge Runtime constraints.

### RLS policy: `WITH CHECK` is invalid on DELETE policies

**Problem:** Several `DELETE` policies were written with `WITH CHECK` instead of `USING`.
`WITH CHECK` is only valid on `INSERT` and `UPDATE`. On `DELETE`, PostgreSQL silently ignores
it in some versions or errors in others — meaning the policy was either unenforced or broken.

**Fix:** All DELETE policies rewritten to use `USING` exclusively. Verified during the RLS audit.

### RLS privilege escalation: requester could self-accept connection requests

**Problem:** The `connection_requests` table had an UPDATE policy for `requester_id`:
`USING/CHECK auth.uid()::text = requester_id`. This allowed the requester to update the
`status` column to `'accepted'` without the addressee ever responding — manufacturing
accepted connections.

**Fix:** Removed the requester UPDATE policy entirely. Requesters can only `DELETE` (cancel)
their own outgoing requests. Only the addressee can UPDATE status (accept/decline).

**Rule:** On tables with multi-party state machines (pending → accepted), only the party who
should change state should have the UPDATE policy. Never give the initiating party UPDATE access
unless you explicitly restrict which columns they can change.

### Web Push doesn't break the no-browser→Supabase rule

**Concern:** would push notifications force browser calls to `supabase.co` (blocked by
corporate DNS filters)? **No.** The browser's push subscription talks to the *browser's own*
push service (`fcm.googleapis.com` / `web.push.apple.com`) — Google/Apple domains, never
`supabase.co`. The only new browser→server call is `POST /api/push/subscribe`, on the app's
own domain. All sending is server-side (Vercel/Postgres → push service → Supabase reads).

### Send push from a `notifications` trigger, not from each action (Option C)

**Problem:** six of the seven notification types are created by DB triggers, only
`post_mention` in TypeScript. Sending push from each originating server action would
duplicate recipient logic in ~7 places and drift from the triggers.
**Decision:** one `AFTER INSERT ON notifications` trigger (the single convergence point)
calls `/api/push/dispatch` via `pg_net`. Sending stays in Next.js + `web-push`; recipient
logic is never duplicated (the dispatcher reads the already-correct row). This also touches
**none** of the seven working notification paths — push is purely additive.
**`pg_net`** is a Supabase-managed extension available on all tiers (same enable mechanism as
the already-used `pg_cron`); its HTTP calls are async, so a dispatch failure never slows or
rolls back the triggering action.

### Notification `entity_id` is not always a post id — resolve before linking

**Problem:** `post_comment` notifications store the **comment** id in `entity_id` (not the
post id), so `/feed/{entity_id}` 404'd. Reactions and top-level mentions store the post id.
This affected the push link, the in-app bell link, and badge-clearing — all built
`/feed/{entity_id}` blindly.
**Fix:** `resolvePostId(entity_id, entity_type)` — when `entity_type = 'comment'`, look up
the comment's `post_id`. Used by the dispatch route, `getNotifications` (resolves an `href`
per row server-side), and `mark_post_notifications_read` (matches comment rows via the
comments→post join).
**Rule:** never assume `notifications.entity_id` is a post id — resolve by `entity_type`.

### The app-icon badge must track the true unread count, not be set-once

**Problem:** the push handler *set* the badge but nothing cleared it; and clearing on tap to
zero would be wrong if other items are unread.
**Fix:** the badge always syncs to the authoritative `/api/notifications/count` total (bell +
messages) — on app mount, every poll, and after read actions. The SW clears on tap; the app
re-syncs on load. Opening a post/conversation marks *those* notifications read so the count
(and badge) drops precisely. iOS on-device confirmed; Android launcher badges are OEM-dependent.

### iOS doubles the app name if the push `title` is also the app name

**Problem:** an installed iOS PWA shows the app name ("Kaenmai") in the notification header
**and** the payload `title` as the bold first line — so `title: "Kaenmai"` printed
"Kaenmai / from Kaenmai / <message>".
**Fix:** put the actual action in `title` (e.g. "X commented on your post"), leave `body`
empty. iOS then shows the app name once (header) and the action once (title).

### Service worker must cache nothing unless you version it

**Decision:** the PWA service worker has no `fetch` handler and caches nothing. It exists only
for installability (iOS requirement) and to host push handlers. An unversioned cache is the
classic way a service worker serves stale pages and appears to "break" a live site — avoided
entirely by caching nothing.

### Advice disclaimer for topic circles — Terms + fine print, not marketing copy

**Problem:** most Vattams are harmless hobby/professional topics, but **Finance** and **Fitness**
can attract member posts that stray toward regulated advice (investment solicitation under
MiFID II / FCA / SEC-FINRA; medical/health advice). The risk is in the *content*, not the
circle names — and Vattams are app-owner-seeded (users can't create them), so there is no
naming-abuse surface.

**Rejected:** appending the caveat to `vattams.description`. That field renders in *two*
places — the discovery card (marketing blurb) and the detail header — so a disclaimer there
would pollute browse copy on every tile and read as cold/ominous, while banner-blindness means
it wouldn't reliably reach the poster either. Worst of both.

**Decision (two layers):**
1. **Binding text in the ToS** (§3 acceptable use): member content — naming Finance and
   Fitness — is peer discussion, not professional financial/investment/legal/medical advice,
   and not a recommendation or solicitation. Users already accept the ToS; this is the
   load-bearing legal version, at zero UX cost.
2. **In-product surfacing** via a nullable `vattams.disclaimer` column, populated only for
   Finance and Fitness, rendered by `VattamDisclaimer` as small italic muted fine print on the
   Vattam **detail page only** (`/discovery/[slug]`) — never on the discovery card, never in the
   Kalam feed. So browse copy stays marketing and the note appears once a member is actually
   reading the circle.

**Deploy-order safety:** `VattamDisclaimer` self-guards on a truthy value, so the app is safe to
ship before or after the migration — a missing/undefined column simply renders nothing.
Migration `20260901100000_vattam_disclaimer.sql`.

**Update (4 Sep 2026):** the circles were renamed in the Vattam-list migration, so the
disclaimers moved with the content risk — Fitness's medical caveat now sits on **Sports**
(which absorbed Fitness) and Finance's investment caveat on **Entrepreneurship** (which
absorbed Finance). The regulated-advice topics still exist inside those broader circles;
the ToS §3 binding text is unchanged.

### Rate limiting by counting recent rows, not a new table (anti-spam)

**Problem:** nothing capped the *velocity* of content creation — a user or compromised account
could flood posts, comments, messages, connection requests, or the moderation queue. (The
150-connection / 1,000-follow caps limit *totals*, not rate.) Roadmap Bucket 1, item #1.

**Decision — count the caller's own recent rows in a sliding window, in the server action:**
- **No `rate_limits` table.** Every target table already has `created_at` and is indexed on its
  owner column, so `checkRateLimit` (`src/lib/rate-limit.ts`) runs one head-only COUNT
  (`.select("id", { count: "exact", head: true }).eq(owner, uid).gte("created_at", since)`) —
  the same idiom as the `/admin` metrics. No new writes, no pruning, self-cleaning.
- **Enforced in the action, before the insert**, returning the existing `ActionResult` shape —
  mirroring the connection-count precheck already in `sendConnectionRequest`. Not a DB trigger:
  keeps per-action friendly messages and stays unit-testable with the Supabase mock.
- **Fails open.** If the COUNT query errors, the action proceeds. A rate meter must not turn an
  internal DB blip into user-visible "can't post" (error-handling rule: recover quietly
  internally); flooding needs many *successful* checks, so one leaked check is harmless.
- Limits live in `RATE_LIMITS` (`src/lib/constants.ts`), next to the network-limit constants.
  Scope (first pass): `createPost`, `addComment`, `sendMessage`, `sendConnectionRequest`,
  `submitReport`. Sliding window (not fixed bucket) → no reset-edge burst.

**No migration** — pure app-layer + tests. Ships independently of any pending schema change.

### Admin moderation: soft-delete for removal, hard-delete stays the author's

**Problem:** `/admin` could change a report's `status` but nothing let a moderator *act* on
the content, and no action was recorded (who/when). Needed real capabilities + an audit trail
(roadmap Bucket 1; DSA groundwork).

**Decisions:**
- **Soft-delete for admin removal** (`removed_at/removed_by/removed_reason` on `posts` and
  `comments`), distinct from the author's own `deletePost`/`deleteComment` which stay **hard
  delete** (GDPR erasure — a different concept, left untouched). Soft-delete keeps the row
  addressable for the audit trail and makes removal reversible (appeal groundwork).
- **Suspension = a third `account_status` value** (`'suspended'`). The feed/discovery/vattam
  RPCs already filter `account_status = 'active'`, so suspended authors drop out with no RPC
  change; `guardDeletionPending` gained a second branch → `/account-suspended`.
- **Read-path filtering is the regression risk.** Every path surfacing a post/comment must
  exclude `removed_at`: the `feed`/`vattam_feed`/`search_posts` RPCs (migration
  `20260901130000`) and the `getPost`/`getPublicPost`/`getComments` queries + their comment
  counts. Deliberately NOT filtered: `/admin` metrics (aggregate history) and the GDPR data
  export (the user's own authored content).
- **Audit log is fail-open** (`logModerationAction`): a logging failure never rolls back the
  moderation action. Each admin action logs last.

**Migration drift found & reconciled:** the live `search_posts` was
`search_posts(p_user_id text, p_query text) SECURITY DEFINER` — hand-applied and never
captured in a migration (the repo's migration defined the older `search_posts(p_query)`
`auth.uid()` version). Migration `20260901130000` captures the true live definition, adds the
`removed_at` filter, and adds the previously-missing `account_status = 'active'` filter.

**Live-DB changes:** three migrations (`20260901110000`–`130000`); the rest is app code.

### Vouch threshold lowered N=2 → N=1 for the single-root alpha (4 Sep 2026)

**Symptom:** the admin (a seeded root) vouched a member; the `affiliation_vouched`
notification fired, but the member stayed T0 and remained Kalam-gated. **Not a bug —
N=2 working as designed:** promotion needs 2 *counted* (anchored) vouches, but the
alpha has effectively **one** root, so a second anchored voucher can't exist and the
verification graph can never ignite (the sparse-network trap the plan's §3.2 flagged
for era-overlap, here hitting the count itself).

**Decision:** lower `AFFILIATION_TRUST.VOUCHES_FOR_T1` to **1** for the alpha — at this
scale the admin *is* the root, so one anchored vouch promoting is the right trade.
**Revisit and raise (≥2)** once multiple independent roots exist, to restore
resistance against a single compromised root. Documented in `constants.ts` and the
plan's open-questions.

**Backfill:** promotion only runs on a *new* vouch, so anyone vouched *before* the
lowering stayed T0 despite now qualifying. Migration `20260904200000` promotes T0
affiliations that already have ≥1 counted vouch and grants those profiles `can_vouch`
(idempotent, data-only).

### Notification badge sits next to the name, not at sentence end (4 Sep 2026)

The verified badge first rendered after the whole notification *label* ("X sent you a
message ✓") because the actor name was baked into a single label string. Fixed by
splitting `NOTIF_LABELS` into `NOTIF_SUFFIX` (the action text only) and rendering
`<name><VerifiedBadge/> + suffix` as JSX, so the badge sits immediately after the name
like every other surface.

### Verified badge — derived from a T1 affiliation, shown everywhere (4 Sep 2026)

A member gets a "verified" mark next to their name once they have ≥1 confirmed
(**T1**) affiliation. **Derived live, never stored** — computed from `affiliations`,
not the stale unused `profiles.is_verified` column (which would go stale the moment a
member's last T1 is removed; that column is left untouched, a possible later drop).

**Two mechanisms, matched to each surface's data source** (there is no shared
name-render component — every surface renders the name inline):
- **RPC-fed surfaces** (feed, Kalam, discovery, search, Vattam people): compute inline
  in SQL — `exists (select 1 from affiliations a where a.profile_id = pr.id and
  a.verification_tier = 'T1')` — appended as `author_is_verified` / `is_verified`.
  Migration `20260904190000` DROP+CREATEs the six RPCs (return-type change); bodies
  were copied **from the live `pg_get_functiondef`**, not the migration history, because
  several had drifted (e.g. `search_people` is `plpgsql` with the sort/org-filter
  signature and never got `shared_vouches`) — copying live avoids silently reverting drift.
- **Plain `.from()` surfaces** (single post, comments, profile, conversations,
  notifications, connections/following/requests): a batch helper
  `getVerifiedProfileIds(ids): Set<string>` (`src/features/affiliations/verified.ts`) —
  one query, **fail-soft** (empty Set on error, so a trust hiccup never breaks a page
  showing a name) — called once per surface, then `is_verified` stamped per person.

**The mark is a distinct Kaenmai teal shield-with-check** (`VerifiedBadge`,
`src/features/affiliations/verified-badge.tsx`), deliberately NOT a clone of X's /
Instagram's checkmark (trademarked). Pure presentation, no `@/auth` import (mirrors
`trust-badge.tsx`), returns null when unverified so callers render it unconditionally.

### Kalam is intent-only — plain tagged posts don't belong there (4 Sep 2026)

**Bug found post-merge:** `vattam_feed` pulled *every* post tagged to a Vattam and
used `intent` only for ranking — so a plain `#Vattam` post (intent null) from an
unconfirmed (T0) author appeared in the Kalam. That contradicted the surface's own
framing ("asks, offers & shares") and leaked past the slice-8 gate (which blocks T0
from *intent* posts but not from plain tagged posts).

**Fix:** `vattam_feed` now filters `where p.intent is not null` (migration
`20260904180000`, CREATE OR REPLACE — same return type). Applies to the caller's own
posts too, so the Kalam is uniformly intent-only. This makes the two rules reinforce:
only T1 authors can create intent posts, and only intent posts appear in the Kalam →
only confirmed people are ever in a Kalam. Plain tagged posts remain in the main feed.

### Affiliation trust — slice 8: Kalam T1 gate binds to intent-typed posts (4 Sep 2026)Final slice. The plan says "posting into a circle's Kalam requires T1", but two
model facts complicate the literal reading: (1) a Vattam is an interest circle with
**no organization**, so "T1 for this circle" has nothing to bind to — the gate
instead requires **≥1 T1 affiliation anywhere** (the author is community-verified
*somewhere*, matching the real threat: a forged *identity*). (2) **Every** post is
technically a Kalam post — all posts carry a mandatory `#`/`##` tag and `vattam_feed`
includes them regardless of `intent` (intent only affects ranking) — so gating "all
Kalam posts" would block all T0 posting, far broader than the §2.4 threat. So the
gate binds to the **intent-typed** post (Ask/Offer/Share): the distinctive Kalam
action that fires `kalam_match` notifications to affiliated strangers (the actual
consent-free injection-with-notification vector). Plain tagged posts stay open to T0.

Enforced in `createPost` (a head-count of the author's `verification_tier='T1'`
affiliations), behind `AFFILIATION_TRUST.KALAM_REQUIRES_T1` — a one-line off switch,
**no migration**, so the gate can be lifted instantly if cold-start friction bites.
**Deploy caveat:** shipped ON while all live members are T0, so Ask/Offer/Share is
frozen until roots are seeded (`/admin` → Verified roots — a seeded root is T1
directly, so the admin can post at once) and vouching propagates others to T1.

### Affiliation trust — slice 1: schema foundation applied (4 Sep 2026)First build slice of the trust plan (`docs/affiliation-trust-plan.md`). Migration
`20260904140000_affiliation_trust.sql`: `affiliations.verification_tier text default
'T0'` (CHECK T0/T1), `profiles.can_vouch boolean default false` (the hidden anchor
capability), and a `vouches` table `(voucher_id text, subject_affiliation_id,
organization_id, counts boolean, created_at)` unique on `(voucher_id,
subject_affiliation_id)`. **Data-model only — every default means zero behaviour
change** (all existing affiliations are T0, no profile can_vouch). `voucher_id` is
`text` (identity columns are text since Auth.js); `vouches` is world-read + `revoke
all from anon, authenticated` (§3), written only via the service role in the later
vouch action. `AFFILIATION_TRUST.VOUCHES_FOR_T1 = 2` constant added next to the
network limits. Applied + verified (columns present, RLS on, no anon grants).

**Tooling gotcha:** `supabase db query --linked --file` returns only the **last**
statement's result set when a file contains multiple `select`s — the earlier ones run
but their output is dropped. Run each verification `select` in its own file/invocation
rather than batching them, or a passing check looks like it "returned nothing".

### Affiliation trust: grade, don't gate (design, not yet built)

**Problem (brainstormed 4 Sep 2026):** affiliations are the product's trust
primitive but are **self-asserted, unverified free text**. A bad actor types "SAP",
picks the same org row everyone else does, and is inside that cluster — listed in
discovery, reading/posting that Vattam's Kalam, sending connection requests. The gate
is "did you *type* SAP," not "can you prove it": a **claim, not a credential.** A
forged affiliation **counterfeits trust** (it doesn't steal data), so it is never
*solved*, only made *uneconomical*.

**Threat-model findings:** (1) the most *dangerous* attacker (social engineer using
"fellow ex-SAP!" to manufacture rapport) and the most *common* one (vanity/gray-zone
claims — interviewed-at, took-a-MOOC) need **opposite** treatments — a barrier vs a
soft signal — so a binary verified/not serves neither. (2) The **accept-gate is the
load-bearing existing defense**: DMs and `@`-mentions already require an *accepted*
connection, so a forger's active reach is throttled by others' judgment. The one
consent-free write path into a circle — **Kalam posting** (+ its `kalam_match`
notifications) — is the **top attack vector.**

**Hard constraints:** defunct/old affiliations can't be verified by any authority
(no `@company.com`, no HR) — and those are the *headline* use case, so
corporate-email verification can't be a universal gate; verification friction hits
cold-start (the #1 product risk); identity (OAuth) ≠ affiliation.

**Decision — grade, don't gate.** Don't block entry; attach a **confidence tier** per
affiliation and let *reach scale with confidence*. Everyone still gets in (cold-start
preserved), but dangerous actions cost trust a forger lacks. **Two visible tiers, not
three:** T0 "self-claimed" (default, read-only in Kalam) → T1 "community-verified" (N
members who share the org **vouch**; unlocks **Kalam posting** + a "✓ confirmed" badge
+ discovery-ranking boost). The would-be third tier collapsed into a **hidden
`can_vouch` capability** (not a badge) — it was conflating *claim-trust* with
*vouching-authority*. **Member vouching is the only organic earn-path** — domain email
(verifies the wrong population: current employees of still-existing orgs, opposite of
the past/defunct headline case) and LinkedIn match (OAuth returns `openid email
profile` only — no employment; partner APIs are gated/paid and still self-asserted)
were both **rejected**. Clusters are **bootstrapped by admin-seeding** a few
known-good roots (T1 + `can_vouch`); from there the web-of-trust grows peer-to-peer,
carrying the defunct-institution cohort no institution can verify. **Same-org is
enough to vouch — no time-period overlap** (era-overlap is self-defeating in a
low-density network; may return later as a ranking weight, never a gate). It compounds
into a self-policing cluster and is the **moat** (a web-of-trust over a shared past —
hard for LinkedIn to replicate). **Sybil-resistance is anchoring:** a vouch counts
only if the voucher's trust traces back to an admin-seeded root via `can_vouch`
(anyone may *tap* confirm; only an anchored tap *counts*, silently) — plus N-of-M and
reputation-staking. **Ranking:** the badge is binary for humans, but the ranker reads
the raw vouch count (continuous), so two display tiers lose no ranking gradient.

**Rejected:** document upload / hard signup verification — fails the
defunct-institution headline case, is a GDPR liability (storing employment docs), and
taxes cold-start worst.

**Full design + open questions (bootstrap root, hard-gate stance, vouching social
dynamics, data model):** `docs/affiliation-trust-plan.md`.

---

## Feature plan

### V1 — Completed

- **Identity:** Auth.js (NextAuth v5) — Google OAuth + LinkedIn OIDC on own domain, account linking with strict email verification
- **Email/password:** Supabase Auth validates password; Auth.js session created manually via `src/lib/auth-session.ts`; email verification via Gmail SMTP; callback creates Auth.js session on verification
- **Profile:** photo (uploadable), headline, location, bio, affiliations, skills/interests; "View public profile" link on profile page; user avatar shown on Profile nav link (desktop + mobile)
- **Profile visibility:** `connections_only` mode hides bio/skills/Vattams from non-connections; affiliations always visible to preserve discovery
- **Discovery:** `/discovery` — Vattam browser (interest circles, joined Vattams sorted to top) → people within each Vattam ranked by affiliation overlap
- **Vattams:** curated interest circles with join/leave/edit, `can_help_with` tags, `want_to_learn` free-text (sets `here_to_learn` automatically), availability signals; empty Vattams show "Be the first to join" CTA
- **Vattam person cards:** show "You both share SAP · Leadership · Running" — shared affiliations and shared Vattams contextualised in one line
- **Social graph:** follow / connect with network limits (150 connections, 1,000 follows)
- **People page action bar:** `ProfileActions` component — Message + Connected▾ (Unfollow/Disconnect) as primary; Block + Report user in `···` overflow menu
- **Content:** rich text posts (TipTap) with mandatory `#Vattam` inline tag (scoped to joined Vattams) and optional `@mention` (connections only), comments with `@mention` support, typed reactions, feed; post card has `···` menu (Edit/Copy/Delete for authors, Report for others)
- **Notifications:** polling (20s); bell excludes `direct_message`; clicking `post_mention` notification goes to the post
- **Messaging:** polling (5s when open); unread dot + bold name on conversation list; badge clears when conversation opened in panel or page; block check on `sendMessage`
- **Search:** navbar typeahead + `/search` page with Vattams / People / Posts / Orgs sections; HTML stripped from post previews
- **Mobile:** full responsive layout — bottom tab bar with user avatar on Profile tab, search takeover, safe-area handling
- **Public sharing:** `/p/[id]` unauthenticated post view with share link, OG tags, join banner
- **Alpha gate:** DB-backed `invites` table managed via `/admin` (empty table = open access); all new users auto-follow admin; admin open messaging without connection
- **Safety:** block user (bidirectional, feed/discovery/messaging enforced), report content/user (5 reasons + details), admin dashboard `/admin` (404 for non-admin)
- **Privacy & data (GDPR):** data export (JSON, Profile → Privacy & data), account deletion (30-day soft delete + pg_cron + Vercel cron), profile visibility toggle
- **18+ gate:** `/onboarding/age` — checkbox confirmation ("I am 18 or older"), `age_verified_at` timestamp stored; `guardAgeVerification()` on all protected pages
- **First-run onboarding:** `/onboarding/welcome` — a skippable step prompting the
  user to add their first affiliation (the action that unlocks discovery/Kalam/
  matching). `guardOnboarding()` (on the feed) redirects here only while the user has
  **no affiliation AND no `onboarded_at`**. It stops appearing permanently as soon as
  **either** condition clears — i.e. the user adds an affiliation, **or** taps "I'll
  do this later" (which sets `onboarded_at`). It is one-time: dismissing once means it
  never shows again. Ongoing nudging then falls to the persistent feed getting-started
  checklist (Add affiliation · Join a Vattam · Complete profile), which ticks off from
  real data and hides itself when all three are done.
- **Legal:** Privacy Policy and Terms of Service updated for GDPR compliance, sub-processors, age policy, block/report tools; governing law replaced with neutral applicable law statement
- **RLS audit:** all 49 policies audited; fixed uuid/text cast mismatches, privilege escalation via requester UPDATE, uncorrelated post_vattams subquery, self-follow prevention
- **PWA & Web Push:** installable home-screen app (manifest + no-cache service worker); Web Push notifications (Option C — one `notifications` trigger → `pg_net` → `/api/push/dispatch` → `web-push`) with per-device opt-in/off; app-icon badge synced to the true unread total. See the PWA & Web Push section above.
- **Test suite:** 437 tests across unit / integration / component layers; CI via GitHub Actions

### Later phases

- Vattam progress tracking / visual circle map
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

---

## Pre-launch legal & compliance checklist

Kaenmai processes personal data (names, email addresses, employment history, profile photos,
messages) for users who may be in the EU, UK, and other jurisdictions with data protection
law (GDPR, UK GDPR, CCPA, etc.). This checklist must be completed before any public launch.

### 🔴 Must have — blocking for public launch

| Status | Item | Notes |
|--------|------|-------|
| ✅ | **Privacy Policy** | Full GDPR-compliant policy at `/privacy` — data categories, legal basis, sub-processors, retention, all 7 GDPR rights, breach notification. Updated 26 Aug 2026. |
| ✅ | **Terms of Service** | Full ToS at `/terms` — 18+ eligibility, acceptable use, block/report tools, deletion, data portability, liability, governing law. Updated 26 Aug 2026. |
| N/A | **Impressum** | Required by §5 TMG (Germany) for **commercially operated** websites. Kaenmai is currently a non-commercial, invite-only Alpha MVP for a limited set of test users, with no revenue or advertising — the obligation does not apply at this stage. Revisit if/when Kaenmai becomes commercial; use a virtual office or registered agent address, not a home address. |
| ✅ | **Account deletion** | Implemented: Profile → Privacy & data → Delete account. Cascades to all tables via FK. |
| ✅ | **30-day soft deletion / recovery window** | `account_status = 'deletion_pending'`, `scheduled_deletion_at = now+30d`. User blocked from app but can cancel. `/account-deletion-pending` page. |
| ✅ | **Permanent deletion job** | pg_cron runs daily at 03:00 UTC (`process_scheduled_deletions()`). Vercel cron at 04:00 UTC deletes from `auth.users`. |
| ✅ | **Data export** | GDPR Art. 20 — JSON export at Profile → Privacy & data → Download my data. Covers profile, affiliations, posts, comments, reactions, connections, messages sent, Vattam memberships. |
| ✅ | **Profile privacy controls** | Profile visibility toggle in Profile → Privacy & data. "Connections only" hides bio, skills, and Vattams from non-connections; affiliations always visible to preserve discovery. |
| ✅ | **Block user** | Bidirectional block. Hides content in feed, Vattam lists, discovery. Prevents messaging. Blocked list + unblock in profile Privacy & data section. |
| ✅ | **Report content / user** | In-app reporting on posts (non-authors), comments (non-authors), and user profiles. 5 reason options + free text. Admin dashboard at `/admin` (admin-only, 404 for others). |
| ✅ | **Contact / privacy email** | `kaenmai.admin@gmail.com` published in Privacy Policy and Terms. |
| ✅ | **Supabase RLS audit** | Full audit completed 26 Aug 2026. Fixed: uuid/text cast mismatch on 20+ policies, privilege escalation via connection_requests requester UPDATE, uncorrelated post_vattams subquery, self-follow prevention, notifications policy type fix, comments DELETE using→WITH CHECK fix. Migration `20260826150000_rls_audit_fixes.sql`. Remaining LOW items documented below. |
| ✅ | **OAuth / privacy disclosures** | Google OAuth consent screen shows Privacy Policy and Terms of Service links. Auth.js requests only `openid email profile` scopes for both Google and LinkedIn — no sensitive scopes. Verified 26 Aug 2026. |
| ✅ | **Third-party processor list** | Sub-processors listed in Privacy Policy: Supabase Inc., Vercel Inc., Google LLC, LinkedIn Ireland. |
| ✅ | **Data retention rules** | 30-day grace period documented. Defined in Privacy Policy section 4. |
| ✅ | **Security / breach process** | Breach notification process (72h supervisory authority, users without undue delay) documented in Privacy Policy section 9. |

### 🟡 Strongly recommended — implement before significant user growth

| Status | Item | Notes |
|--------|------|-------|
| ✅ | **Cookie / consent management** | Session-only cookies — no consent banner needed. Product metrics are computed from data already stored (aggregate row counts on `/admin`), introducing no cookies, no per-user tracking, and no new data collection — so **no CMP is required**. Add a CMP only if a third-party/cookie-based analytics tool is ever introduced. |
| ✅ | **Moderation / admin dashboard** | `/admin` route (404 for non-admins). Product-metrics strip (aggregate counts) + reports list with Review / Action / Dismiss status workflow, admin content actions (remove post/comment, suspend user), a per-report audit-history trail, and the invite-gate manager. |
| ✅ | **Moderation audit log** | Every moderator action (report status change, post/comment removal, user suspend/unsuspend, invite add/remove) is recorded in `moderation_actions` with actor + timestamp, surfaced as an inline history trail per report on `/admin`. |
| 🟡 | **Appeal mechanism** | No formal appeal flow yet, but groundwork laid: content removal is soft-delete (reversible) and suspension is reversible; the `/account-suspended` page links a contact-based appeal. A structured appeals queue is still to come. |
| ✅ | **Rate limiting / anti-spam** | Per-user velocity limits on the five content-creating actions (post, comment, message, connection request, report), enforced in the server actions by counting the caller's own recent rows in a sliding window. See the decisions log. |
| ❌ | **Account recovery process** | No documented flow for users who lose access to their OAuth provider or email. |
| ❌ | **Session management** | No "log out of all devices" or active session list. |
| ✅ | **18+ age policy** | Age gate at `/onboarding/age` (day/month/year picker, blocks under-18). DOB + `age_verified_at` stored on profile. Documented in ToS (section 1) and Privacy Policy (section 7). |

### 🟢 Later — when Kaenmai grows

| Item | Notes |
|------|-------|
| Sophisticated moderation tooling | ML-assisted content moderation, hash-matching for known CSAM, etc. |
| Automated abuse detection | Pattern detection for spam, coordinated inauthentic behaviour, credential stuffing. |
| DSA transparency reporting | EU Digital Services Act requires large platforms (>45M EU users) to publish transparency reports. Not applicable yet but worth designing for. |
| Formal data protection governance | Documented policies, staff training, internal DPO if legally required (GDPR Article 37). |
| DPIAs | Data Protection Impact Assessments for higher-risk processing (e.g. if recommendation engine or AI features are introduced). |
| Dedicated DPO | Required under GDPR if processing at scale or processing special-category data. |
| Advanced privacy controls | Granular control over who sees each field, activity status, read receipts, etc. |
| Regional data architecture | EU data residency (Supabase EU region), data localisation for other jurisdictions. |

> **Note:** Privacy Policy and Terms of Service pages (`/privacy`, `/terms`) already exist as
> routes in the app. The legal text needs to be written and reviewed by a lawyer before launch.
> The Impressum can be a static page or a footer link added to `/privacy`.



### Public sharing: separate route vs ungating existing page
**Decision:** Created `/p/[id]` as a new public route rather than making `/feed/[id]` conditionally render based on auth state.
**Why:** Keeping the two concerns separate avoids conditional logic branching throughout the existing page (reaction bar, comment composer, delete button all depend on auth). The public page is a clean read-only view; the authenticated page retains full interactivity. No shared component needed beyond the post body renderer.
**`getPublicPost()` vs `getPost()`:** A separate query function omits the `my_reaction` sub-query entirely — no need to handle a nullable userId in the existing query. Clean separation at the data layer too.

### Share button: client component in a server component file
**Problem:** `post-card.tsx` is a Server Component (no `"use client"`). The share button needs `navigator.clipboard` (browser API) and `useState` for the "Copied!" feedback.
**Solution:** Extract as `share-button.tsx` — a minimal `"use client"` component. The server component imports and renders it. This follows the same pattern as `ReactionBar`, `DeletePostButton` etc. — the card is server-rendered, interactive islands are client components.

### Prisma-managed tables miss the RLS convention → Supabase advisory
**Problem (2 Sep 2026):** Supabase emailed two *critical* advisories (`rls_disabled_in_public`, `sensitive_columns_exposed`). Root cause, verified against the live catalog: the four Auth.js tables (`authjs_users/accounts/sessions/verification_tokens`) had **RLS off** *and* the `anon` role held full CRUD — so session tokens and OAuth access/refresh tokens were readable via PostgREST with the public anon key (account-takeover vector). Every table in `supabase/migrations/` has RLS enabled (`20260826150000_rls_audit_fixes.sql`), but these four are created by **Prisma / `@auth/prisma-adapter`**, which runs *outside* the Supabase migration history, so they never got it. Supabase's legacy "auto-expose new tables" default (deprecated in `config.toml`, removed 2026-10-30) is what granted `anon` access.
**Fix:** migration `20260902100000_rls_authjs_tables.sql` — `enable row level security` + `revoke all ... from anon, authenticated` on all four. Safe because the app only touches these via the service role / Prisma superuser, both of which bypass RLS and grants (343 tests still green).
**Rule going forward:** after ANY Prisma migration that adds a table (or any new public table outside `supabase/migrations/`), run the RLS catalog check and confirm `relrowsecurity=true` + no anon grants. Codified in `CLAUDE.md` §3.

### pre-push hook blocks pushing a red test suite
**Problem:** CI (`.github/workflows/test.yml`) runs tests *after* a push to `main`, and Vercel deploys from `main` — so a red CI means a broken deploy is already live. The "run tests locally before pushing" discipline needed a machine-level guard.
**Solution:** a local `pre-push` git hook (`.git/hooks/pre-push`) runs `npm test` and blocks the push on failure. Plain hook, **no husky** (a one-file guard doesn't justify a dependency — see `.claude/rules/dependencies.md`). It skips gracefully (non-blocking) if `node_modules` is absent, and honors `git push --no-verify` for emergencies.
**Caveat:** `.git/hooks/` is **not version-controlled** — it does not travel to a fresh clone or a new machine. Recreate it there (the script is small; its content is described in `CLAUDE.md` §1.2). CI remains the backstop regardless.
**Update (6 Sep 2026):** the hook now also runs `npm run check:types-fresh`
(`scripts/check-types-fresh.sh`, which *is* version-controlled) after `npm test`, to
block a push when `database.types.ts` has drifted from the live schema. That step is
best-effort (skips offline / no `.env.local`); recreate the hook itself per §1.2.

### Online presence is poll-derived, not stored as history

**Decision:** presence (online / away / offline) is derived at read time from a
single `last_active_at timestamptz` on `profiles` that is **overwritten** on each
heartbeat — we keep **no activity log**. Realtime/WebSocket presence is impossible
here anyway (corporate DNS blocks `*.supabase.co`; Realtime is banned), so presence
piggybacks on polling. Storing one overwritten timestamp (not a trail) keeps this as
ordinary personal data, not GDPR special-category, and mirrors the `age_verified_at`
"store only what you need" decision — nothing new to export, nothing extra to delete
(the column is on `profiles`, already cascade-deleted). Thresholds live in
`src/lib/presence.ts` (`resolvePresence`): <2 min online, 2–15 min away, else offline.

### The notification-count poll doubles as the presence heartbeat

**Decision:** rather than add a new interval or a `/api/presence/heartbeat` route
(which would double app-wide request volume every 20s), the existing 20s
`GET /api/notifications/count` poll writes `last_active_at` for the caller. The write
is added to that route's existing `Promise.all`. **Always write, regardless of
`presence_enabled`** — the reciprocal privacy rule is applied only at display, so
re-enabling presence is instant (no "offline until next poll" gap). The route's early
401 means the heartbeat only fires for signed-in users.

### Presence privacy is reciprocal and enforced only in `resolvePresence`

**Decision:** `presence_enabled boolean default true` on `profiles`. When a user turns
it off they appear offline to everyone **and** see no one else's status (WhatsApp-style
reciprocity). The rule lives in one pure function, `resolvePresence(viewerEnabled,
targetEnabled, lastActiveAt, now)` → `online|away|offline|null` — `null` means "render
no dot". `last_active_at` is still written for a disabled user (see above); only the
resolver suppresses it. Every surface resolves **server-side** (avoids `Date.now()`
drift in client components) and passes a resolved `PresenceState` into the card. The
viewer's own flag reaches each page via `getViewerPresenceEnabled(userId)`
(`src/lib/presence-queries.ts`); in messaging it's read from whichever conversation
participant *is* the viewer, so no extra query is needed there.

**Surfaces (all people-oriented):** person profile, Vattam person cards, messaging
(list + thread), connections list, People search results (`search_people` RPC), and
the notification bell (actor dot). Deliberately **not** the feed / post cards —
async content where a live dot on an old post conflates "active now" with the post's
age; presence belongs where you decide who to reach out to *now*. When extending,
`GET /api/notifications` (the 20s bell poll) must resolve presence the same way the
server render (`getNotifications`) does, or the dot appears on first paint and
vanishes on refresh — the route was made consistent for exactly this reason.

### Adding columns to an existing RLS table needs no RLS/grant migration

**Note:** the presence columns were added to `profiles`, which already has RLS enabled
and `anon`/`authenticated` grants handled (`20260826150000_rls_audit_fixes.sql`). New
**columns** inherit the table's existing policies — no new RLS work. The `CLAUDE.md` §3
catalog check is specifically for new **tables** created outside `supabase/migrations/`
(Prisma), not for column additions. (The person-list RPCs did need `DROP FUNCTION` +
`CREATE` because their return type changed — see the return-type learning above.)

### A schema-dependent deploy without its migration crashes the page (not "safe")

**What happened (3 Sep 2026):** the presence feature was pushed to `main` and deployed
while its two migrations were still pending on the live DB. I had reasoned the app was
"safe pre-migration" because columns default sensibly — but that only holds for
**fail-soft** read paths. The connections queries (`getMyConnections` /
`getPendingRequests` / `getFollowing`) do `if (error) throw error`; with
`select ... last_active_at, presence_enabled` hitting a DB that lacked those columns,
PostgREST returned an error, the query threw, and `/connections` rendered the root
error boundary — surfacing as **"Something went wrong" / minified React #441**.

**Fix:** applied the migrations (`supabase db push --linked`); the page recovered with
no code change. The code was correct — the schema simply wasn't there yet.

**Rule:** code and schema ship together. When a change adds a migration its own code
depends on, apply the migration as part of shipping (with user confirmation, since it
writes to the live DB) — do not defer it. Never assume "safe pre-migration" unless
every new read path is verified fail-soft (returns `[]`/null on error rather than
throwing). Codified in `CLAUDE.md` §1.5.

### Vattam list migration — rename-in-place, and merge without collision

**What (4 Sep 2026):** the original 10 circles (Running, Painting, Public Speaking, AI,
Reading, Fitness, Entrepreneurship, Leadership, Philosophy, Finance) were replaced by a
new curated 10 (Entrepreneurship, Technology, Career, Leadership, Philosophy, Science,
Arts, Books, Sports, Culture), each gaining a `topics text[]` catalogue. Migration
`20260904120000_vattams_new_list.sql`.

**Why the migration shape matters:** Vattams are fully data-driven — no slug/name is
hardcoded in app code — so the whole list change is a data migration, no code change to
switch circles. Two constraints drove the technique:
- `vattam_members` is `unique (profile_id, vattam_id)` and `post_vattams` is PK
  `(post_id, vattam_id)`. When **two old circles merge into one** (Running + Fitness →
  Sports; Finance → Entrepreneurship), a member/post attached to both would violate the
  constraint under a naive `UPDATE ... SET vattam_id = target`.
- The FK is `on delete cascade`, so deleting an old circle before re-pointing would drop
  its members and tags.

**Technique:** (1) **rename-in-place** for 1:1 maps (painting→Arts, ai→Technology,
reading→Books, public-speaking→Career, running→Sports) — the row id is preserved, so
members and post tags follow for free, zero re-point. (2) For true merges, **union not
overwrite**: union the colliding members' `can_help_with`/`availability` (keep earliest
`joined_at`), move the non-colliding ones, de-dupe `post_vattams` the same way, then
delete the source row (cascade clears any leftover collider rows). (3) `insert` the two
circles with no old source (Science, Culture). Disclaimers moved with the content:
Sports inherited Fitness's medical caveat, Entrepreneurship inherited Finance's
investment caveat.

**Rule:** to merge one social-graph node into another, rename-in-place when you can
(id preserved), and when you must re-point a uniquely-keyed edge table, union the
colliders before deleting the source — never a blind `UPDATE`.

### `##topic` tagging — a topic tag is its parent Vattam's tag

**What:** posts can be tagged with `##Topic` (e.g. `##Startups`) alongside `#Vattam`.
A topic belongs to a parent Vattam, so a `##topic` tag writes a normal `post_vattams`
row for that parent — the post enters that Vattam's Kalam **with no RPC change** (the
`vattam_feed` RPC already selects via `post_vattams`). A separate `post_topics` table
records *which* topic. A `##topic` alone satisfies the mandatory-tag rule (it implies a
Vattam); `##` autocomplete is scoped to joined Vattams' topics (mirrors the `#` rule).
Posts only — comments have no Vattam tagging and aren't a Kalam surface.

**TipTap `#`/`##` trigger collision (the hard part):** the topic instance uses
`char: "##"` (works in `@tiptap/suggestion@3.30.2` — the matcher slices `char.length`),
but the single-`#` Vattam suggester would still match the leading/second `#` and fight
the topic dropdown. Fix: the Vattam suggester gets a `findSuggestionMatch` override
(wrapping the exported default) that returns `null` when the matched `#` is the second
`#` of a `##` (char before is `#`) or is immediately followed by `#`. The `##` instance
is also registered before the `#` one as a secondary guard. **Risk:** `char:"##"` relies
on 3.30.2's `slice(char.length)` — a unit test asserting `##sta`→`sta` is the intended
guard; fallback is a single-`#` suggester matching only `##…`.

**Serialization:** the topic node serializes as
`<span data-type="topic-tag" data-id="<parent-vattam-id>" data-label="<Topic>"
data-vattam-slug="<parent-slug>">`. It carries the parent **slug** because
`renderMentions` links a topic to `/discovery/{slug}` and the topic label is not a slug
(the vattam-tag branch's `label→slug` derivation would be wrong for topics). Tag
extraction and `renderMentions` scan spans by `data-type` and pull attrs independently
(attribute order varies — same rule as the existing vattam-tag extraction). Shared
extractors live in `src/features/posts/extract-tags.ts` (used by both the composer and
the edit form, replacing a duplicated `extractVattamIds`).

### A pure presentational component must not transitively import `@/auth`

**What (4 Sep 2026, affiliation-trust slice 5/6):** the trust badge was first
defined *inside* `affiliation-row.tsx`, which also imports the `vouchForAffiliation`
server action (→ `@/auth` → `next-auth`). When `affiliation-list.tsx` imported the
badge from there, a previously-pure render test (`affiliations-section.test.tsx`)
transitively pulled `next-auth`, which fails to load in jsdom ("Cannot find module
next/server") — the same reason composers are integration-tested, not render-tested.

**Fix:** extract the pure `TrustBadge` to its own module (`trust-badge.tsx`), no
server-action import. Components that only *show* trust import the badge; only the
interactive `AffiliationRow` (which actually vouches) pulls the action chain, and its
own test mocks `vouch-actions`.

**Rule:** keep pure presentational components in a module free of server-action
(`@/auth`) imports, so they can be render-tested and freely reused. Co-locating a
badge with the action that mutates it couples every consumer to `next-auth`.

### Single-post page reuses `PostMenu` for edit/delete (one editor, not two)

**What:** the post detail page (`/feed/[id]`) used a separate `EditPostButton` (a `✏️`
icon opening an editor with a row of clickable Vattam chips) + `DeletePostButton`, while
the feed card used `PostMenu` (the `···` dropdown whose edit mode is the TipTap editor
with inline `#`/`##` autocomplete and the "Type # to tag a Vattam or ## to tag a topic —
required" hint). Result: two divergent edit UIs, and the detail page's chip-based one
predated `##topic` tagging so it couldn't tag topics at all. Fixed by rendering the same
`PostMenu` on the detail page (it needs `myVattamIds`, so the page now also calls
`getUserVattams`). `EditPostButton` and `DeletePostButton` had no other callers and were
deleted (with `DeletePostButton`'s 4-test suite) in the same change.

**Why it laid out correctly:** `PostMenu`'s edit mode returns a full-width column as the
component's entire output, and it sits as a sibling of the `flex:1` author-info div in a
horizontal author row — identical structure on both surfaces, so the layout the feed
already proved carries over unchanged.

**Delete must navigate, or the detail page 404s.** `deletePost` only
`revalidatePath("/feed")`s; it does not (and can't usefully) revalidate `/feed/[id]`.
On the feed card, deleting and staying put is fine — the card just vanishes on the next
render. On `/feed/[id]` the current route's post is now gone, so a re-render hits
`notFound()` → a bare 404 (this was a latent bug even with the old `DeletePostButton`,
which also never navigated — unifying on `PostMenu` just made delete easy to reach from
the detail page and surfaced it). Fix: `PostMenu.handleDelete` does
`router.push("/feed")` on success. Graceful on both surfaces — a benign feed refresh
from a card, a return-to-feed from the detail page. Regression test:
`post-menu.test.tsx` asserts delete → `router.push("/feed")`, and no navigation on
error. That test stubs `@tiptap/react` (`useEditor`/`EditorContent`) and
`@/features/reports/actions` — `PostMenu` pulls in `ReportModal → reports/actions →
@/auth`, and live next-auth/TipTap don't load in jsdom (the same reason composers are
tested at the integration layer, not render-tested).

### Profile Posts section — PostgREST embed relationship is named after the table, not the FK column (6 Sep 2026)

**What:** added a "Posts" section to `/people/[id]` (below Interests & Skills),
showing an author's posts newest-first, **only when the viewer is a mutual
accepted connection** (`isConnected && !isAnyBlock`). Backed by
`getPostsByUser(authorId, viewerId)` in `posts/queries.ts`.

**The bug (feature shipped but showed nothing):** the first version embedded the
Vattam tags as `post_vattams ( vattam (id, name, emoji, slug) )`. There is **no
relationship named `vattam`** — the `post_vattams` FK column is `vattam_id`
referencing `public.vattams`, so PostgREST names the embed after the **foreign
table (`vattams`)**, not the singular `vattam` nor the FK column. An unknown
relationship name makes PostgREST error on the *whole* `.select()`, so
`if (error) throw error` fired and no posts ever rendered. Tests were green because
the thenable-self mock never exercises real relationship resolution, and **no test
covered the new function at all** (the real miss — new behavior shipped untested).

**Fix:** embed as `post_vattams ( vattams (id, name, emoji, slug) )` — matching the
already-working `src/features/privacy/actions.ts` (`post_vattams(vattams(name, slug))`).
To alias the key, prefix it: `vattam:vattams(*)` (as `vattam/queries.ts` does). Also
populated real `comment_count`/`reaction_count`/`my_reaction` (the first version
hardcoded them to 0, so the reaction bar was dead) by batching count queries over the
post ids, mirroring `getPost`.

**Rule:** a PostgREST embedded select names the relationship after the **foreign
table**, not the FK column or a singular guess. When embedding, copy the name from an
existing working query for that table, or alias explicitly with `alias:table(...)`.
And: every new query function gets a test — a passing suite with an untested new
function proves nothing (see the testing rule).

### Generated DB types wired into the Supabase clients (6 Sep 2026)

**What:** `src/lib/database.types.ts` is generated from the live schema
(`npm run gen:types` → `supabase gen types typescript --linked`) and the three
Supabase clients (`server.ts`, `admin.ts`, `client.ts`) are typed with the
`Database` generic. This is the structural fix for the profile-Posts bug class: a
wrong embed relationship name or column now fails `tsc` at build time (Vercel runs
`tsc`), instead of erroring only at runtime against live PostgREST — which the
mocked test suite can never catch (the thenable-self mock doesn't resolve
relationships).

**Blast radius was small:** fully typing the clients surfaced only 8 errors across 6
files, all narrow fixes — and **one was a real latent bug**: the GDPR data export
(`privacy/actions.ts`) selected `created_at` from `authjs_users`, a column that
doesn't exist (the Prisma `User` model has no `created_at`), so the select silently
failed and `member_since` was **always null**. Now sourced from `profiles.created_at`
(regression test in `privacy.actions.test.ts`). The types caught a bug that had
shipped unnoticed — the payoff of typing beyond just the embed-name class.

**Freshness:** `npm run check:types-fresh` (`scripts/check-types-fresh.sh`)
regenerates to a temp file and diffs the committed one; wired into the pre-push hook
after `npm test`. Best-effort — self-skips when offline / no `.env.local` / no
supabase CLI; CI can't run it (no DB creds, Supabase mocked). So: **after any
migration, `npm run gen:types` and commit the result with the migration.**

**Rule:** the generated types are the enforced source of truth for schema
*mechanics*; ARCHITECTURE + `docs/data-model.md` are for *meaning* and the FK/embed
map. Type new query surfaces against the client (don't `as`-cast away the safety
except at genuinely-dynamic edges like the one computed-key update payload).

### FeedSwitcher UX — segmented control pill

**What:** the `FeedSwitcher` on the `/feed` page was redesigned from two independent
buttons to a single segmented control (a pill-shaped toggle) and repositioned
below the `PostComposer`, aligned to the right.

**Why:** the previous design of two separate buttons was visually disjointed and
didn't clearly signal they were part of the same selection group. A segmented
control (pill) provides a more cohesive "on/off" or "two-face" UX that follows
modern design patterns. Repositioning it below the composer puts the view-switching
action closer to the primary feed-consumption area.

### Feed view switch has no loading feedback — dim the posts region in place (7 Sep 2026)

**Problem:** the Kaenmai / My Posts switcher navigates via `router.push('/feed?view=…')` —
a **search-params-only change on the same route segment**. Next.js does NOT show the
route's `loading.tsx` for that: the server component re-runs its queries silently and
the old posts just sit there until the new ones replace them. No feedback, which reads
as a dead UI (especially in standalone PWA mode, where there's no browser loading bar).

**Decision — `FeedPostsArea` wrapper, dimmed in place over placeholder skeletons:**
- A client component wraps **only the switcher row + posts region**; the
  `PostComposer` (and greeting, nav) stay outside, so they never flicker or dim.
  The posts render into it as RSC `children` (the server page keeps building the
  empty-state/cards — `PostCard` stays a server component, no post data is
  serialized into the client).
- On switch click the wrapper sets `pendingView` and immediately renders the posts
  region **dimmed (`opacity: 0.45`) + `inert`** — the old posts stay visible as
  context (product decision: dimmed/disabled beats empty placeholder skeleton
  cards; an in-place state change reads faster and preserves position). `inert`
  (React 19 boolean prop) handles pointer-events, focus, and a11y in one; `aria-busy`
  announces the wait.
- **Release signal:** the server page passes `view` (from `searchParams`) as a prop.
  When a render arrives where `view` differs from the value captured at click time,
  the new data has landed → dimming releases in the same render the new posts appear.
  A **fail-soft 8s timeout** releases a stuck state if navigation resolves without the
  view prop ever changing (fast A→B→A click whose final URL equals the starting URL
  — the view prop can't distinguish "same data arrived" from "nothing happened").
- **No-op clicks do nothing:** clicking the already-active tab issues no navigation
  and no dimming. The guard compares against `pendingView ?? view` (the *effective*
  view), so a fast A→B→A double-click still issues both navigations (last one wins)
  instead of swallowing the second click against a stale prop.
- `FeedSwitcher` gained an optional `onSwitch` callback — the wrapper delegates
  navigation through it; without the prop it keeps its own `router.push` (standalone
  usage, existing tests unchanged).

**Test note:** jsdom does not implement the reflected `inert` IDL property
(`element.inert === undefined`); assert on the `inert` **attribute**
(`toHaveAttribute("inert")`) — React 19 renders `inert=""` when true and omits it
when false, which is the real contract.

---

## Testing

**Stack:** Vitest + `@testing-library/react` + jsdom. No real database or Supabase project needed — all external calls are mocked.

```bash
npm test              # run all tests once (used in CI)
npm run test:watch    # watch mode during development
npm run test:coverage # lcov + text coverage report
```

### Layout

| Layer | Directory | Count | What it covers |
|-------|-----------|-------|----------------|
| Unit | `src/__tests__/unit/` | 111 | `sanitize.ts`, `invite.ts`, `time.ts`, `constants.ts`, `push.ts`, `presence.ts`, tag extractors, `renderMentions`, verified badge |
| Integration | `src/__tests__/integration/` | 231 | All server actions + all API route handlers (incl. vouch, admin-seed roots, admin members search) |
| Component | `src/__tests__/components/` | 95 | React components via `@testing-library/react` |

### Supabase mock pattern

All integration tests share a "thenable-self" mock: a single object where every chainable method (`from`, `select`, `insert`, `delete`, `eq`, `or`, …) returns `self`, and `self` is thenable so `await chain.eq(...)` resolves to a controllable `resolveWith` value. Terminal calls (`single`, `maybeSingle`, `upsert`) are `vi.fn()` and can be overridden per-test.

```ts
let resolveWith: unknown = { error: null };
const self: Record<string, unknown> = {};
const chainFn = () => self;

function wireChain() {
  for (const m of ["from", "select", "insert", "update", "delete", "eq", "or", ...]) {
    self[m] = chainFn;
  }
  self.then = (resolve, reject) => Promise.resolve(resolveWith).then(resolve, reject);
  self.single = mockSingle;      // vi.fn() — override per test
  self.maybeSingle = mockMaybeSingle;
}

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));
```

To simulate a DB error in any test: `resolveWith = { error: { message: "..." } }`.  
To simulate a specific terminal result: `mockSingle.mockResolvedValueOnce({ data: ..., error: null })`.

### Adding tests for new code

- **New server action** → add a file in `src/__tests__/integration/` following the thenable-self pattern above.
- **New API route** → same directory; mock `@/auth` and `@/lib/supabase/server`.
- **New React component** → add a file in `src/__tests__/components/`; mock server actions with `vi.mock("@/features/.../actions", () => ({ ... }))`.
- **New pure utility** → add a file in `src/__tests__/unit/`; no mocks needed.

### CI

`.github/workflows/test.yml` runs `npm test` on every pull request and every push to `main`. No secrets are required — all Supabase calls are mocked offline.

---

- **App:** Next.js on Vercel
- **Data / Storage:** Supabase (Postgres + Storage)
- **Auth (OAuth):** Auth.js v5 — Google + LinkedIn, sessions in Supabase Postgres via Prisma
- **Auth (email/password):** Password validated via Supabase Auth; Auth.js session created manually (see `signInWithEmail` in `src/app/auth/actions.ts`); verification email via Gmail SMTP
- **Email verification:** Supabase Auth sends the link → user clicks → `/auth/callback` verifies token
- **OAuth redirect URIs:** `kaenmai.vercel.app/api/auth/callback/google` and `.../linkedin`
- **Avatar storage:** Supabase Storage `avatars` bucket (public), uploaded via `/api/profile/avatar`
- **CDN / WAF:** Cloudflare added in Stage 2, in front of Vercel

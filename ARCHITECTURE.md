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
`authjs_users → profiles → affiliations → organizations → follows → connection_requests → posts → comments → reactions → conversations → messages → notifications`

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
- **comments** — replies to posts (plain text).
- **reactions** — typed reactions on posts: like / celebrate / insightful / support.
- **conversations** — one row per accepted-connection pair (canonical order enforced by trigger).
- **messages** — 1:1 direct messages within a conversation.
- **notifications** — per-profile activity feed. Types: `follow`, `connection_request`,
  `connection_accepted`, `post_reaction`, `post_comment`, `direct_message`.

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
| `/discovery` | People from your Affiliations (affiliation-overlap ranked) |
| `/connections` | Connection requests + accepted connections + following list |
| `/profile` | Edit profile + avatar upload + manage affiliations |
| `/people/[id]` | Public person profile |
| `/messages` | Conversations list |
| `/messages/[id]` | Single conversation thread |
| `/search` | Search results page (People / Posts / Orgs) |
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

### Instagram-style full-width search on mobile
**Problem:** Fixed-width search input in a 52px navbar leaves very little space on 375px screens.
**Solution:** Search icon expands to a full-width overlay covering the entire navbar (absolute
positioned, `z-index: 20`), with a ✕ close button. `k-search-wrap` is set to `position: static`
on mobile so the absolute form anchors to `k-navbar-inner`, not the 34px wrap element.

---

## Feature plan

### V1 — Completed

- **Identity:** Auth.js (NextAuth v5) — Google OAuth + LinkedIn OIDC on own domain, account linking
- **Email/password:** Supabase Auth with email verification (Gmail SMTP)
- **Profile:** photo (uploadable), headline, location, bio, affiliations
- **Discovery:** `/discovery` — affiliation-overlap ranked people suggestions
- **Social graph:** follow / connect with network limits (150 connections, 1,000 follows)
- **Content:** rich text posts (TipTap), comments, typed reactions, feed with personalised greeting
- **Notifications:** polling via `/api/notifications/count` every 20s
- **Messaging:** polling via `/api/messages` every 5s while a conversation is open
- **Search:** navbar typeahead + `/search` page with People / Posts / Orgs sections
- **Mobile:** full responsive layout — bottom tab bar, search takeover, safe-area handling
- **Public sharing:** `/p/[id]` unauthenticated post view with share button, OG tags, join banner

### Later phases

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
- **Auth (OAuth):** Auth.js v5 — sessions in Supabase Postgres via Prisma
- **Auth (email/password):** Supabase Auth + Gmail SMTP (kaenmai.admin@gmail.com)
- **OAuth redirect URIs:** `kaenmai.vercel.app/api/auth/callback/google` and `.../linkedin`
- **Avatar storage:** Supabase Storage `avatars` bucket (public), uploaded via `/api/profile/avatar`
- **CDN / WAF:** Cloudflare added in Stage 2, in front of Vercel

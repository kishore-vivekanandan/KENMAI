# Architecture

This document captures the data model and feature plan for Kaenmai. It is a
living design doc, not a spec — expect it to change as the product is validated.

## Guiding principles

1. **Modular monolith first.** One Next.js app, one Postgres database. Split
   into services only when a component becomes a real bottleneck.
2. **The affiliation is the primitive.** Unlike a generic social network, the
   core object is not the "friend" edge — it is the *shared past affiliation*
   that two users have in common. The graph is built on top of that.
3. **Validate before you scale.** Every infrastructure choice is the cheapest
   one that answers "will people use this?" (see the staged evolution in the
   README).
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

**Current browser-safe API routes (all go through `kaenmai.vercel.app`):**

| Route | Purpose |
|-------|---------|
| `GET /api/notifications/count` | Unread bell + message badge counts (polled every 20s) |
| `GET /api/notifications` | Full notification list for bell panel |
| `GET /api/messages?conversation_id=` | Message thread polling (every 5s) + side panel load |
| `GET /api/search/typeahead?q=` | Navbar search dropdown |
| `GET /api/search/org-members?org_id=` | Org member expansion in search results |
| `GET /api/organizations/search?q=&kind=` | Affiliation autocomplete |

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
| `src/lib/supabase/client.ts` | Anon-key browser client for Realtime subscriptions |
| `prisma/schema.prisma` | Auth.js session tables schema |
| `prisma.config.ts` | Prisma connection config (pgbouncer transaction mode) |

---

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
- **follows** — directed, instant follow edge. Capped at **1,000** per user.
- **connection_requests** — mutual explicit requests with optional note.
  `pending → accepted / declined`. Capped at **150 connections** per user.
  Enforced by DB trigger with row-level locking.
- **posts** — text content authored by a profile.
- **comments** — replies to posts.
- **reactions** — typed reactions on posts: like / celebrate / insightful / support.
- **conversations** — one row per accepted-connection pair (canonical order enforced by trigger).
- **messages** — 1:1 direct messages within a conversation.
- **notifications** — per-profile activity feed. Types: `follow`, `connection_request`,
  `connection_accepted`, `post_reaction`, `post_comment`, `direct_message`.

### Network limits

| Resource | Limit | Enforcement |
|----------|-------|-------------|
| Connections | 150 | `respond_to_connection_request()` RPC with row lock |
| Following | 1,000 | `enforce_following_limit()` trigger |

### Row Level Security

RLS is enabled on all tables. Since the service role key is used server-side, RLS functions as a safety net rather than the primary enforcement layer. All tables have minimal `world_read` policies. Write access is enforced in application code via Auth.js session checks.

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

## UI / Design system

All styling uses a custom `k-` prefixed CSS class system defined in `src/app/globals.css`.
No Tailwind utility classes in components. Key classes:

- Layout: `k-page`, `k-card`, `k-card-link`
- Typography: `k-page-title`, `k-section-title`, `k-back`
- Buttons: `k-btn-primary`, `k-btn-outline`, `k-btn-ghost`
- Forms: `k-input`, `k-label`, `k-filter-bar`
- Navigation: `k-navbar`, `k-nav-link`, `k-search-input`, `k-typeahead`
- Engagement: `k-reaction`, `k-chip`, `k-counter`, `k-badge`
- Messaging: `k-msg-bubble`, `k-msg-thread`, `k-side-panel`
- Notifications: `k-panel`, `k-notif-item`

Fonts: **DM Sans** (primary) + **Inter** (fallback), loaded via `next/font/google`.
Palette: navy `#1E2A3B` (navbar), teal `#0D9488` (accents), cool-gray `#F1F4F8` (surface).

## Page routes

| Route | Description |
|-------|-------------|
| `/` | Public landing page |
| `/login` | Sign in / Sign up (Google, LinkedIn, Email+Password) |
| `/auth/callback` | OAuth + email verification callback |
| `/auth/reset-password` | Request password reset |
| `/auth/update-password` | Set new password after reset link |
| `/feed` | Social feed (default post-login page) |
| `/discovery` | People from your Kaenmai (affiliation-overlap) |
| `/connections` | Connection requests + accepted connections |
| `/profile` | Edit profile + manage affiliations |
| `/people/[id]` | Public person profile |
| `/messages` | Conversations list |
| `/messages/[id]` | Single conversation thread |
| `/search` | Search results page (People / Posts / Orgs) |
| `/about` | About Kaenmai |
| `/privacy` | Privacy policy |
| `/terms` | Terms of service |

## Feature plan

### V1 — Completed

- **Identity:** Auth.js (NextAuth v5) — Google OAuth + LinkedIn OIDC on own domain, account linking
- **Email/password:** Supabase Auth with email verification (Gmail SMTP)
- **Profile:** photo, headline, location, bio, affiliations
- **Discovery:** `/discovery` — affiliation-overlap ranked people suggestions
- **Social graph:** follow / connect with network limits (150 connections, 1,000 follows)
- **Content:** posts, comments, typed reactions, feed
- **Notifications:** polling via `/api/notifications/count` every 20s. Bell badge excludes `direct_message` type (shown in messages badge only).
- **Messaging:** polling via `/api/messages` every 5s while a conversation is open. Messages badge polls same count endpoint.
- **Search:** navbar typeahead + `/search` page with People / Posts / Orgs sections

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

## Deployment

- **App:** Next.js on Vercel
- **Data / Storage / Realtime:** Supabase
- **Auth (OAuth):** Auth.js v5 — sessions in Supabase Postgres via Prisma
- **Auth (email/password):** Supabase Auth + Gmail SMTP (kaenmai.admin@gmail.com)
- **OAuth redirect URIs:** `kaenmai.vercel.app/api/auth/callback/google` and `.../linkedin`
- **CDN / WAF:** Cloudflare added in Stage 2, in front of Vercel

### Identity column types

All user-identity columns (`profiles.id`, `author_id`, `profile_id`, `follower_id`, etc.) are `text` type — not `uuid`. This allows Auth.js UUIDs and any future auth provider IDs to be stored without type conflicts. The `authjs_users.id` column generates UUIDs via `gen_random_uuid()::text`.

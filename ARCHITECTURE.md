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

## Data model (PostgreSQL / Supabase)

Full entity chain:
`users → profiles → affiliations → organizations → follows → connection_requests → posts → comments → reactions → conversations → messages → notifications`

### Core entities

- **profiles** — 1:1 with Supabase `auth.users`. Display name, headline,
  avatar, location, bio, verification status.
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

Supabase RLS is on for every table. Default posture: world-readable public content,
self-write only for identity/relationships. All policies defined alongside migrations.

## Key RPCs (PostgreSQL functions)

| Function | Purpose |
|----------|---------|
| `find_or_create_organization(name, kind)` | Atomic org dedup via slug |
| `people_with_shared_affiliations()` | Discovery feed — affiliation-overlap ranked |
| `shared_affiliations(target_uuid)` | Shared orgs between current user and target |
| `feed()` | Posts from self + follows + accepted connections |
| `network_counts()` | Current user's connection + following counts |
| `respond_to_connection_request(id, status)` | Atomic accept with limit enforcement |
| `get_or_create_conversation(other_id)` | Find/create DM conversation (connections only) |
| `mark_notifications_read()` | Batch mark all unread notifications as read |
| `search_people(query, sort, org_type, org_name)` | Affiliation-gated people search |
| `search_posts(query)` | Tiered post search (own → connections → affiliation peers) |
| `search_orgs(query)` | Org search with peer member count |
| `search_org_members(org_id, limit, offset)` | Paginated org member list |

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

- **Identity:** Google OAuth, LinkedIn OIDC, Email + Password auth with verification
- **Profile:** photo, headline, location, bio, affiliations
- **Discovery:** `/discovery` — affiliation-overlap ranked people suggestions
- **Social graph:** follow / connect with network limits
- **Content:** posts, comments, typed reactions, feed
- **Notifications:** real-time in-app bell (Supabase Realtime)
- **Messaging:** real-time 1:1 DM, side panel + full page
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
- **Data / Auth / Storage / Realtime:** Supabase
- **Email:** Gmail SMTP (kaenmai.admin@gmail.com) via Supabase Auth
- **CDN / WAF:** Cloudflare added in Stage 2, in front of Vercel

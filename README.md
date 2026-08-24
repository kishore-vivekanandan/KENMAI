# Kaenmai

**Where past connections become future possibilities.**

🔗 Live: **https://kaenmai.vercel.app**

Kaenmai (Tamil: கேண்மை — *enduring fellowship / a lasting bond*) is a platform
for people who share an **affiliation** — ex-companies (SAP, Google, ISRO),
ex-universities (IIT), ex-teams, ex-communities — to reconnect and exchange
knowledge, mentorship, opportunities, and relationships.

It is **not** LinkedIn (generic professional networking), and **not** just an
alumni network (which restricts to universities). The distinctive insight:

> A shared affiliation becomes the starting point for a new relationship.

You may have left the institution, but the relationship you formed there still
matters. Kaenmai turns a former affiliation into the seed of a continuing bond:

```
Affiliation → Shared experience → Kaenmai → New relationships → Mentorship / ideas / opportunities
```

---

## Tech stack

V1 targets the fastest path to validation at ~€0, no credit card required.

| Layer            | Choice                                                              |
| ---------------- | ------------------------------------------------------------------- |
| Web frontend     | Next.js 16 (App Router) + React 19 + TypeScript                     |
| Styling          | DM Sans + Inter fonts, custom `k-` CSS design system                |
| Hosting          | Vercel                                                              |
| Database         | Supabase (PostgreSQL) — data + storage                              |
| File storage     | Supabase Storage (`avatars` bucket, public)                         |
| Auth             | **Auth.js (NextAuth v5)** — Google OAuth, LinkedIn OIDC             |
| Auth sessions    | Prisma + `@auth/prisma-adapter` → stored in Supabase Postgres       |
| Email/password   | Supabase Auth (email verification via Gmail SMTP)                   |
| Notifications    | Polling via `/api/notifications/count` (20s interval)               |
| Messaging        | Polling via `/api/messages` (5s interval while conversation open)   |
| Rich text        | TipTap (headless) — Bold, Italic, Underline, Hyperlinks             |
| HTML sanitization| Custom allowlist sanitizer (`src/lib/sanitize.ts`) — zero deps      |
| Email            | Gmail SMTP via Supabase (kaenmai.admin@gmail.com)                   |
| CDN / WAF        | Cloudflare (added in Stage 2)                                       |
| Mobile           | React Native + Expo (later phase)                                   |

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the data model and feature plan.

### Staged evolution

| Stage | Trigger        | Infrastructure                                        |
| ----- | -------------- | ----------------------------------------------------- |
| 1     | Validate idea  | Vercel + Supabase (~€0)                               |
| 2     | Media/traffic  | + Cloudflare CDN / R2 in front, keep Supabase (~€0)   |
| 3     | Real traction  | AWS + PostgreSQL + Redis + queues + Cloudflare        |
| 4     | Serious scale  | Multi-region, dedicated search, recommendation infra  |

### Cost caveats (know these before going commercial)

- **Supabase Free** pauses a project after ~1 week of inactivity. Fine for
  active MVP development; not for a live product with real users.
- **Vercel Hobby** is for personal / non-commercial use per its terms. Reassess
  the hosting plan before operating Kaenmai as a commercial startup.

---

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# then fill in your Supabase project values

# 3. Run the dev server
npm run dev
```

## Environment variables

Copy [`.env.example`](./.env.example) to `.env.local` and fill in the values. Never commit `.env.local`.

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (public — only used server-side now) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only service role key (bypasses RLS — all DB queries) |
| `DATABASE_URL` | Supabase Postgres connection string (pgbouncer transaction mode, port 6543) |
| `AUTH_SECRET` | Random 32-char secret for Auth.js session signing (`openssl rand -base64 32`) |
| `AUTH_TRUST_HOST` | Set to `true` on Vercel |
| `AUTH_GOOGLE_ID` | Google OAuth Client ID |
| `AUTH_GOOGLE_SECRET` | Google OAuth Client Secret |
| `AUTH_LINKEDIN_ID` | LinkedIn App Client ID |
| `AUTH_LINKEDIN_SECRET` | LinkedIn App Client Secret |
| `NEXT_PUBLIC_SITE_URL` | App base URL (e.g. `https://kaenmai.vercel.app`) |
| `KAENMAI_INVITE_EMAILS` | Comma-separated list of invited emails for Alpha access. Leave empty to disable the gate. |

---

## Repository status

### Completed (V1 + Beta polish)

- [x] Repo structure + docs
- [x] Next.js 16 App Router scaffold with DM Sans / Inter fonts
- [x] Custom `k-` CSS design system (navy/teal palette)
- [x] Supabase schema + migrations (profiles, organizations, affiliations)
- [x] **Auth.js (NextAuth v5)** — Google OAuth + LinkedIn OIDC via own domain (`kaenmai.vercel.app/api/auth/callback/*`)
  - Account linking: same email across Google + LinkedIn → one profile, no duplicates
  - Database sessions stored in Supabase Postgres via Prisma adapter
  - OAuth callbacks go through `kaenmai.vercel.app` — no third-party auth domain in the browser
- [x] Email + Password auth (signup / signin / reset) via Supabase Auth + Gmail SMTP
- [x] Deployed to Vercel (https://kaenmai.vercel.app)
- [x] Profiles + affiliations (edit profile, add/list/remove affiliations, org dedup)
- [x] **Profile enrichment** — global skills/interests (comma-separated, saved to `profile_skills` table)
  - Shown on `/profile` as editable "Interests & Skills" section
  - Shown on `/people/[id]` as read-only chips
- [x] **Profile picture upload** — camera overlay on avatar, uploads via `/api/profile/avatar`, stored in Supabase Storage (`avatars` bucket), no direct browser→Supabase calls
- [x] Discovery (`/discovery`) — **Vattam browser** (interest circles) + people within each Vattam ranked by affiliation overlap
- [x] **Vattams** — curated interest circles (Running, Painting, Public Speaking, AI, Reading, Fitness, Entrepreneurship, Leadership)
  - Join a Vattam with optional `can_help_with` tags and availability signals (questions / mentorship / coffee chat)
  - Vattam people list: shows shared affiliation chips + help chips + availability badges
  - `/people/[id]` shows target's joined Vattams with their help signals
  - Vattams appear in navbar typeahead and full `/search` results
- [x] Social graph — follow (one-way, limit 1,000) and connect (mutual, limit 150)
- [x] **Rich text post composer** — TipTap editor with Bold / Italic / Underline / Hyperlink toolbar
  - HTML stored in existing `body text` column, sanitized server-side and client-side
  - Backward-compatible: existing plain-text posts render unchanged
  - Custom zero-dependency HTML sanitizer (`src/lib/sanitize.ts`) — no `jsdom` runtime dep
  - **Optional Vattam tag** — pill-style selector tags a post to a Vattam; appears as a teal chip next to the author name in the feed, links to `/discovery/[slug]`
- [x] Posts / comments / typed reactions (feed scoped to follows + connections)
- [x] **Time-based greeting on feed** — "Good morning/afternoon/evening, [name]" replacing plain "Your feed" heading
- [x] **Connections page redesigned** — sections for Your Connections (with count) and Following (with count + Unfollow)
- [x] **Notifications** — polling-based in-app bell (every 20s via `/api/notifications/count`)
  - Triggers: follow, connection request/accepted, post reaction, post comment
  - Direct messages excluded from bell — shown in messages badge only
- [x] **Direct messaging** — polling-based 1:1 between accepted connections (5s when conversation open)
  - Side panel (navbar chat icon) + dedicated `/messages` and `/messages/[id]` pages
- [x] **No direct browser → Supabase calls** — all client-side fetching proxied through `/api/*` routes
- [x] **Search** — navbar typeahead + `/search` page
  - Sectioned results: **Vattams**, People, Posts, Organizations
  - Vattams: matched by name (ilike), links directly to `/discovery/[slug]`
  - People: sort by most shared / recent / alphabetical; filter by org type + org name
  - Posts: ranked by tier (own → connections/follows → affiliation peers)
  - Organizations: inline member expansion with pagination
- [x] **Public post sharing** — share any post via `/p/{id}` without requiring login
  - Share button on every post card copies the direct link to clipboard
  - Public view shows post body, author, read-only reaction counts, comment count
  - "Join Kaenmai" banner below the post for non-member conversion
  - Open Graph meta tags for rich link previews in Slack, WhatsApp, iMessage
  - `/feed/[id]` remains auth-gated with full interactive features unchanged
- [x] **Full mobile responsiveness**
  - Bottom tab bar (Feed / Discover / Connect / Profile) on mobile — desktop keeps top navbar
  - Instagram-style full-width search takeover on mobile
  - Sign-out moved to Profile page header on mobile
  - All panels, dropdowns, and inputs constrained to viewport width
  - `100dvh` for message thread (accounts for mobile browser chrome)
- [x] Kaenmai logo (people-as-K mark) across all pages
- [x] Favicon set (16px, 32px, 180px Apple touch, 192/512px Android)
- [x] Google Search Console verification + SEO metadata

### Planned

- [ ] Vattam-scoped feeds (posts filtered by Vattam)
- [ ] Vattam progress tracking / visual graph
- [ ] User-suggested Vattams (moderated approval flow)
- [ ] Communities
- [ ] Groups, events, jobs
- [ ] Recommendation engine
- [ ] AI-powered search
- [ ] Mobile app (React Native + Expo)

# Kaenmai

**Where past connections become future possibilities.**
🔗 Live: [https://kaenmai.vercel.app](https://kaenmai.vercel.app)

Kaenmai (Tamil: கேண்மை — *enduring fellowship / a lasting bond*) is a platform
for people who share affiliations to reconnect and exchange knowledge, mentorship,
and opportunities.

It is **not** LinkedIn (generic professional networking), and **not** just an
alumni network (university-only). The distinctive insight: **a shared affiliation
becomes the starting point for a new relationship.**

```
Affiliation → Shared experience → Kaenmai → New relationships → Mentorship / ideas / opportunities
```

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# then fill in your Supabase project values

# 3. Run the dev server
npm run dev
```

See [Development Guide](docs/deployment/development.md) for full setup.

---

## Key Features

✨ **Affiliation-Centric Networking** - Not generic, not university-only
🎯 **Vattam Circles** - Curated interest groups with Kalam feeds
💬 **Rich Messaging** - 1:1 conversations with push notifications
🔒 **GDPR Compliant** - Built-in privacy controls
📱 **Installable PWA** - Home screen app with push support

[View Architecture →](#tech-stack)
[Explore Features →](#repository-status)
[Development →](#getting-started)

---

## Tech Stack

### Core Components

| Layer | Technology |
|-------|------------|
| **Web frontend** | Next.js 16 (App Router) + React 19 + TypeScript |
| **Styling** | DM Sans + Inter fonts, custom `k-` CSS design system |
| **Hosting** | Vercel |
| **Database** | Supabase (PostgreSQL) + Storage |
| **Auth** | Auth.js (NextAuth v5) - Google + LinkedIn OAuth |

### Advanced Features

- **Rich Text Editor** - TipTap with mentions & tagging
- **Web Push** - Lock/home-screen notifications via VAPID
- **PWA** - Installable with `display: standalone`
- **Messaging** - Polling-based with 5s refresh

See [ARCHITECTURE.md](ARCHITECTURE.md) for full data model and feature plan.

### Evolution Stages

| Stage | Trigger | Infrastructure |
|-------|---------|----------------|
| **1** | Validate idea | Vercel + Supabase (~€0) |
| **2** | Media/traffic | + Cloudflare CDN (~€0) |
| **3** | Real traction | AWS + PostgreSQL + Redis |
| **4** | Serious scale | Multi-region with dedicated search |

[See Cost Analysis →](docs/deployment/cost-analysis.md)

---

## Repository Status

### ✅ Completed (V1 + Beta Polish)

Core social loop: identity → profile → affiliations → discovery → connect → post → message → notify

**Implemented Features**

- Profiles with affiliations & global skills/interests
- Vattams with topic tagging and Kalam feeds
- Social graph (follow 1,000 limit, connect 150 limit)
- Rich text posts with @mentions & #Vattam tags
- 1:1 messaging with unread indicators
- Web Push notifications with badge sync
- Discovery engine with affiliation overlap
- Affiliation trust system (T0 → T1 verification)
- Online presence indicators
- GDPR compliance (export, deletion, visibility)

[See Product Roadmap →](docs/product/roadmap.md)

### 📋 Planned Features

- Vattam progress tracking
- User-suggested Vattams
- Communities & groups
- Recommendation engine
- Mobile app (React Native)

[View Full Roadmap →](docs/product/roadmap.md)

---

## Environment Variables

See [Environment Variables Guide](docs/deployment/environment-variables.md) for detailed configuration.

### Quick Setup

```bash
# Copy template
cp .env.example .env.local

# Fill in your Supabase project values

# Required categories
- Supabase connection strings
- OAuth provider credentials
- Auth.js configuration
- Web Push VAPID keys

# Never commit .env.local
```

## Testing

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # Coverage report
```

### Test Layers

| Layer | Location | Coverage |
|-------|----------|----------|
| Unit | `src/__tests__/unit/` | HTML sanitizer, utilities, network limits |
| Integration | `src/__tests__/integration/` | Server actions & API routes |
| Component | `src/__tests__/components/` | React components |

Tests run automatically on every PR and push to `main`.

---

## Development Workflow

1. **Feature Development**
   - Create feature branch: `git checkout -b feat/your-feature`
   - Implement in `src/features/your-feature/`
   - Add tests

2. **Database Changes**
   - Create migration: `supabase migration create <name>`
   - Apply: `supabase db push --linked`
   - Regenerate types: `npm run gen:types`

3. **Pre-Push Hook**
   - Runs `npm test`
   - Checks `npm run check:types-fresh`
   - Blocks if failing

4. **Deployment**
   - Push to `origin/main`
   - Vercel deploys automatically

See [Development Guide](docs/deployment/development.md) for details.

---

## Additional Resources

📚 **[ARCHITECTURE.md](ARCHITECTURE.md)** - Data model & auth architecture
📋 **[docs/](docs/)** - Full documentation hierarchy
🎯 **[docs/product/](docs/product/)** - Product guides & assessment
🛠️ **[docs/deployment/](docs/deployment/)** - Setup & operation guides
🔍 **[docs/testing/](docs/testing/)** - Testing approach

---

**Built with** Next.js, Supabase, Auth.js, and ❤️ for enduring fellowship.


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
| Notifications    | In-app polling via `/api/notifications/count` (20s) + Web Push to the phone |
| Push / PWA       | Installable home-screen app; Web Push via `web-push` + VAPID, dispatched by a `notifications` trigger through `pg_net` |
| Messaging        | Polling via `/api/messages` (5s interval while conversation open)   |
| Rich text        | TipTap (headless) — Bold, Italic, Underline, Hyperlinks, `@` mentions, `#` Vattam tags |
| HTML sanitization| Custom allowlist sanitizer (`src/lib/sanitize.ts`) — zero deps, allows mention/vattam-tag spans |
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

## Testing

```bash
npm test              # run all tests once
npm run test:watch    # watch mode during development
npm run test:coverage # coverage report
```

The test suite has three layers — all mocked, no external services needed:

| Layer | Location | What it covers |
|-------|----------|----------------|
| Unit | `src/__tests__/unit/` | Pure logic: HTML sanitizer, invite gate, time formatting, network limits |
| Integration | `src/__tests__/integration/` | Server actions (posts, connections, vattam, profiles) and all API routes — Supabase mocked |
| Component | `src/__tests__/components/` | React components via `@testing-library/react` — server actions mocked |

Tests run automatically on every pull request and push to `main` via `.github/workflows/test.yml`.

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
| `KAENMAI_ADMIN_PROFILE_ID` | `authjs_users.id` of the admin account — all new users auto-follow this profile; admin can message anyone without a connection. |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Web Push VAPID keypair (`npx web-push generate-vapid-keys`). Private key is server-only. |
| `VAPID_SUBJECT` | VAPID contact URI, e.g. `mailto:kaenmai.admin@gmail.com`. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Same as `VAPID_PUBLIC_KEY`, exposed to the browser for subscribing. |
| `PUSH_DISPATCH_SECRET` | Shared secret guarding `POST /api/push/dispatch` (must match the `app_config` seed). See `docs/pwa-push-plan.md`. |

---

## Repository status

### Completed (V1 + Beta polish)

- [x] Repo structure + docs
- [x] Next.js 16 App Router scaffold with DM Sans / Inter fonts
- [x] Custom `k-` CSS design system (navy/teal palette)
- [x] Supabase schema + migrations (profiles, organizations, affiliations)
- [x] **Auth.js (NextAuth v5)** — Google OAuth + LinkedIn OIDC via own domain
  - Account linking: same email across Google + LinkedIn → one profile, no duplicates
  - Database sessions stored in Supabase Postgres via Prisma adapter
- [x] Email + Password auth (signup / signin / reset) via Supabase Auth + Gmail SMTP
- [x] Deployed to Vercel (https://kaenmai.vercel.app)
- [x] Profiles + affiliations (edit profile, add/list/remove affiliations, org dedup)
- [x] **Affiliations UX** — list and add form merged into single section (no split cards)
- [x] **Profile enrichment** — global skills/interests (`profile_skills` table)
- [x] **Profile picture upload** — camera overlay, uploads via `/api/profile/avatar`, Supabase Storage
- [x] **User avatar on Profile nav link** — desktop navbar and mobile bottom tab bar show the user's own avatar
- [x] Discovery (`/discovery`) — **Vattam browser** (joined Vattams sorted to top) + people within each Vattam ranked by affiliation overlap
- [x] **Vattams** — curated interest circles (Entrepreneurship, Technology, Career, Leadership, Philosophy, Science, Arts, Books, Sports, Culture), each with a set of covered **topics**
  - Join with `can_help_with` tags, availability signals (questions / mentorship / coffee chat)
  - **"What do you want to learn?"** free-text field — sets `here_to_learn` boolean automatically; shown on person card as "Wants to learn …"
  - Empty Vattams show "Be the first to join" instead of "0 members"
  - **Vattam person cards** show "You both share SAP · Leadership · Running" — shared orgs + shared Vattams in one contextual line
- [x] Social graph — follow (one-way, limit 1,000) and connect (mutual, limit 150)
- [x] **Online presence** — green/amber activity dot (online / away; offline hidden) on the person profile, Vattam cards, messaging list + thread, connections list, People search, and the notification bell. Poll-derived from a single `last_active_at` (no history); reciprocal per-user privacy toggle in Profile → Privacy & data. Not shown on the feed (async content).- [x] **Rich text post composer** — TipTap editor with Bold / Italic / Underline / Hyperlink
  - **`#` Vattam tagging** inline (mandatory) — type `#` to tag a Vattam you've joined; scoped to joined Vattams only; hint shown below composer
  - **`##` topic tagging** inline — type `##` to tag a topic of a joined Vattam (e.g. `##Startups`); the topic resolves to its parent Vattam, so the post lands in that Vattam's Kalam, and a `##` tag alone satisfies the mandatory-tag rule; renders as a link to the parent Vattam
  - **`@` people mentions** inline — type `@` to tag an accepted connection; fires `post_mention` notification; mention node renders as teal link
  - Vattam tags render as purple `#Name` links in the feed
  - Both `@` and `#` available in the edit flow (post menu → Edit)
- [x] **Comments** — TipTap editor with `@` mention support; renders mention/vattam-tag links correctly
- [x] **Post card `···` menu** — Edit / Copy link / Delete in a dropdown (owner only); Comment link stands alone at the bottom for all users
- [x] Posts / comments / typed reactions (feed scoped to follows + connections)
- [x] **Time-based greeting on feed**
- [x] **Connections page** — sections for Your Connections and Following with counts
- [x] **Notifications** — bell (all types except `direct_message`); `post_mention` type added; clicking any notification routes correctly
- [x] **Web Push notifications** — installable PWA; lock/home-screen push (message / mention / reaction / comment / follow / connect); per-device enable & turn-off; app-icon badge synced to unread count; iOS 16.4+ (Add to Home Screen first) and Android
- [x] **Direct messaging** — unread dot + bold name on conversation list; badge clears when conversation opened (panel or page); `markConversationRead` RPC scoped per conversation
- [x] **No direct browser → Supabase calls** — all client-side fetching via `/api/*` routes
- [x] **Search** — navbar typeahead + `/search` page (Vattams / People / Posts / Orgs)
- [x] **Public post sharing** — `/p/[id]` unauthenticated view, OG tags, join banner
- [x] **Full mobile responsiveness** — bottom tab bar (incl. messages pages) with user avatar on Profile tab
- [x] **Loading skeletons** — route-level `loading.tsx` fallbacks show a skeleton (matching the real navbar/bottom-nav chrome) during navigation, so standalone PWA users get feedback where there's no browser bar
- [x] **Kalam (Vattam feeds)** — each Vattam has a "Kalam" (களம்) surface: intent-typed posts (Ask / Offer / Share), affiliation-gated (you only see posts from people you share a past with) and ranked by reciprocal intent, not recency. People stay the primary surface. Matched Asks/Offers notify the right affiliated people (capped, not spammy).
- [x] **Affiliation trust (grade, don't gate)** — affiliations carry a confidence tier (self-claimed → community-verified) earned via **member vouching** (confirm a shared org on connect or from a profile), anchored to admin-seeded roots. A **verified badge** shows next to verified members' names everywhere; discovery ranking weights corroboration; posting an Ask/Offer/Share requires a confirmed affiliation. See [`docs/affiliation-trust-plan.md`](./docs/affiliation-trust-plan.md).
- [x] **Notification preferences** — three curated toggles (Direct interactions / Kalam opportunities / Network effect) in Profile → Privacy & data; enforced at delivery (bell + push).
- [x] **Network effect signal** — when someone you share an affiliation with joins Kaenmai, you're notified (retention half of cold-start).
- [x] **First-run onboarding** — skippable `/onboarding/welcome` (add your first affiliation) + a feed getting-started checklist (Add affiliation · Join a Vattam · Complete profile).
- [x] **Product metrics** — aggregate, privacy-by-design analytics on `/admin` (no cookies, no per-user tracking — just counts of existing data).
- [x] Kaenmai logo + favicons + SEO metadata
- [x] **Test suite** — 437 tests (unit / integration / component); CI via GitHub Actions

### Planned

- [ ] Vattam progress tracking / visual graph
- [ ] User-suggested Vattams (moderated approval flow)
- [ ] Communities
- [ ] Groups, events, jobs
- [ ] Recommendation engine
- [ ] AI-powered search
- [ ] Mobile app (React Native + Expo)

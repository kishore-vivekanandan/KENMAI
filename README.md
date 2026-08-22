# Kaenmai

**Where past connections become future possibilities.**

🔗 Live: **https://kaenmai.vercel.app**

Kaenmai (Tamil: கேண்மை — *enduring fellowship / a lasting bond*) is a platform
for people who share a **past affiliation** — ex-companies (SAP, Google, ISRO),
ex-universities (IIT), ex-teams, ex-communities — to reconnect and exchange
knowledge, mentorship, opportunities, and relationships.

It is **not** LinkedIn (generic professional networking), and **not** just an
alumni network (which restricts to universities). The distinctive insight:

> A shared past becomes the starting point for a new relationship.

You may have left the institution, but the relationship you formed there still
matters. Kaenmai turns a former affiliation into the seed of a continuing bond:

```
Past affiliation → Shared experience → Kaenmai → New relationships → Mentorship / ideas / opportunities
```

---

## Tech stack

V1 targets the fastest path to validation at ~€0, no credit card required.

| Layer            | Choice                                      |
| ---------------- | ------------------------------------------- |
| Web frontend     | Next.js (App Router) + React + TypeScript   |
| Hosting          | Vercel                                       |
| Database         | Supabase (PostgreSQL)                        |
| Auth             | Supabase Auth (Google / Apple / Microsoft)  |
| Storage          | Supabase Storage (profile photos, media)    |
| Realtime         | Supabase Realtime (notifications, messages) |
| CDN / WAF        | Cloudflare (added in Stage 2)               |
| Mobile           | React Native + Expo (later phase)           |

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the data model and feature plan.

### Staged evolution

The stack is deliberately chosen to start free and scale only when traction
justifies the cost. **Do not** start with microservices, Kubernetes, or
multi-region on day one — build a modular monolith first.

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

Copy [`.env.example`](./.env.example) to `.env.local` and fill in the values
from your Supabase project settings. Never commit `.env.local`.

## Repository status

- [x] Repo structure + docs
- [x] Next.js app scaffold
- [x] Supabase client wiring (browser + server + session proxy)
- [x] Supabase schema + migrations (profiles, organizations, affiliations)
- [x] Auth (V1) — Google OAuth login, callback, protected dashboard
- [x] Deployed to Vercel (https://kaenmai.vercel.app)
- [x] Profiles + affiliations (edit profile, add/list/remove affiliations, org dedup)
- [x] Discovery — people who share your past (feed + person detail)
- [x] Social graph — follow (one-way) and connect (mutual request + note)
- [x] Posts / comments / reactions (feed scoped to follows + connections)
- [ ] Communities
- [ ] Discovery / search
- [ ] Notifications + direct messaging

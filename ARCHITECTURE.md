# Architecture

This document captures the V1 data model and feature plan for Kaenmai. It is a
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

## V1 data model (PostgreSQL / Supabase)

Natural relational shape:
`users → profiles → affiliations → connections → posts → comments → reactions → communities → memberships → messages → notifications`

### Entities

- **profiles** — 1:1 with Supabase `auth.users`. Display name, headline,
  avatar, location, bio, verification status.
- **organizations** — canonical entities users affiliate with: companies,
  universities, teams, communities, projects. De-duplicated so overlaps are
  computable (e.g. everyone who put "SAP" maps to one org row).
- **affiliations** — the core primitive. `(profile_id, organization_id, role,
  started_on, ended_on)`. A user's history of past (and present) belonging.
- **connections** — explicit relationship edges between profiles. Directed
  `follow` and/or symmetric `connect` (pending/accepted). Distinct from the
  *derived* overlap suggestions.
- **posts** — text / image / link content authored by a profile, optionally
  scoped to a community.
- **comments** — threaded replies to posts.
- **reactions** — likes / reactions on posts and comments.
- **communities** — user-created spaces (often mapping to an organization),
  with membership, moderators, and rules.
- **memberships** — `(profile_id, community_id, role)`.
- **messages** — direct 1:1 messages between profiles.
- **notifications** — per-profile activity feed (new follower, mention, reply,
  suggested connection).

### Row Level Security

Supabase RLS is on for every table. The default posture: a user can read public
content and write only their own rows. Policies are defined alongside each
migration, not bolted on afterward.

## Feature plan

### V1 — the validation build

- **Identity:** sign up / login, Google / Apple / Microsoft OAuth.
- **Profile:** photo, location, profession / interests, verification.
- **Affiliations:** add former companies, universities, teams, communities.
- **Social graph:** follow / connect, followers/following, *suggested people
  from shared affiliations* (the differentiator).
- **Content:** posts (text / image / link), reactions, comments, hashtags.
- **Communities:** create, join, community feed, moderators, rules.
- **Discovery:** search people / communities / posts; overlap-based suggestions.
- **Communication:** notifications, direct messaging.

### Later phases

Groups, events, jobs, pages, creator profiles, a recommendation engine, AI
moderation, AI-powered search, an AI community assistant, video, live streaming.

### The longer-term direction

Beyond "posts and likes," the defensible product is a **knowledge graph** over
who people are, what they know, what they want to learn, and who they should
meet — feeding a **matching engine** for mentors, jobs, and co-founders. This
is where Kaenmai diverges from being "another social network." It is a north
star, not V1 scope.

## Deployment (V1)

- **App:** Next.js on Vercel (Hobby for dev; reassess before commercial use).
- **Data / Auth / Storage / Realtime:** Supabase.
- **CDN / WAF:** Cloudflare added in Stage 2, in front of Vercel.

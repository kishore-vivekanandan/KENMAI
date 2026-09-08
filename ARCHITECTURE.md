# Architecture

This document provides a high-level overview of the Kaenmai architecture. For detailed specifications, please refer to the specialized documents in the [`/docs`](./docs) directory.

## Guiding Principles

1. **Modular monolith first.** One Next.js app, one Postgres database. Split into services only when a component becomes a real bottleneck.
2. **The affiliation is the primitive.** Unlike a generic social network, the core object is not the "friend" edge — it is the *shared past affiliation* that two users have in common. The graph is built on top of that.
3. **Validate before you scale.** Every infrastructure choice is the cheapest one that answers "will people use this?" (see the staged evolution in the README).
4. **No direct browser → Supabase calls. Ever.** All client-side data fetching must go through Next.js API routes on `kaenmai.vercel.app`. See [docs/browser-data-fetching.md](./docs/browser-data-fetching.md).

---

## Core Concept: The Affiliation Graph

A generic network stores a symmetric `friendship(user_a, user_b)` edge. Kaenmai instead stores each user's affiliations, then *derives* potential connections from overlaps:

```
Kishore  ──affiliation──▶  SAP (2017–2021)  ◀──affiliation──  Ravi
Kishore  ──affiliation──▶  IIT              ◀──affiliation──  Priya

  ⇒ "You and Ravi both worked at SAP between 2017 and 2021."
  ⇒ "You and Priya both studied at IIT."
```

The overlap is the *reason to connect* — surfaced by the discovery engine before any explicit connection exists.

---

## Architecture Documentation

Detailed specifications are split into the following documents:

### Core Systems
- **[Authentication Architecture](./docs/auth.md)**: OAuth, Email/Password, and identity mapping.
- **[Browser Data Fetching Rule](./docs/browser-data-fetching.md)**: Mandatory constraints for client-side data access.
- **[Data Model](./docs/data-model.md)**: ER diagram, foreign key map, and PostgREST embed reference.
- **[Key RPCs](./docs/rpc.md)**: Catalog of PostgreSQL functions and their purposes.

### Feature Specifications
- **[Kalam (Vattam Feeds)](./docs/kalam.md)**: Intent-driven, affiliation-gated discovery surfaces.
- **[PWA & Web Push](./docs/pwa-push.md)**: Installability, push notification paths, and badge management.
- **[Rich Text Posts](./docs/rich-text.md)**: TipTap integration, storage, and sanitization.
- **[Page Routes](./docs/routes.md)**: Map of all application routes.

### UI & Design
- **[Design System](./docs/design.md)**: CSS class system, mobile responsiveness, and loading skeletons.

### Process & History
- **[Learnings & Decisions Log](./docs/decisions.md)**: Durable record of technical trade-offs and architectural evolutions.

---

## Feature Plan

For the current shipping status and planned future phases, see the [`docs/product/roadmap.md`](./docs/product/roadmap.md).

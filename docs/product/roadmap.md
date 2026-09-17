# Kaenmai — Functionality Roadmap

**Status as of 30 Aug 2026.** The core social loop is complete and working in
production (invite-only alpha): identity (OAuth + email/password) → profile →
affiliations → discovery → follow/connect (150/1000 limits) → post/comment/react
(rich text, `#Vattam` tags, `@mentions`) → 1:1 messaging → notifications (in-app
polling + Web Push) → search → block/report + `/admin` → GDPR tooling (export,
30-day deletion, visibility) → installable PWA with loading skeletons.

**Bottom line:** no *feature* is missing to validate the alpha — the loop works.
What's missing splits into three buckets. This doc prioritizes them. Effort is
rough (S = <1 day, M = 1–3 days, L = 1–2 weeks) for a single developer with AI
assistance.

Legend: 🔴 do before/while inviting real users · 🟡 soon after · 🟢 later/scale.

---

## Bucket 1 — Operational & safety hardening (bites you *with* real users)

These aren't glamorous, but they become painful precisely because people use the
app. Verified: none of these exist today.

| Pri | Item | Why it matters | Effort | Notes |
|-----|------|----------------|--------|-------|
| ✅ | **Rate limiting / anti-spam** | DONE (1 Sep 2026). Per-user velocity limits on the five content-creating actions, enforced in the server actions by counting the caller's recent rows in a sliding window — no new table (every relevant table has `created_at`, indexed on its owner column), fail-open. | M | Shipped: `checkRateLimit` (`src/lib/rate-limit.ts`), `RATE_LIMITS` (`src/lib/constants.ts`), wired into `createPost`, `addComment`, `sendMessage`, `sendConnectionRequest`, `submitReport`. |
| ✅ | **Account recovery** | DONE (Sept 2026). Manual recovery flow for users who lost OAuth access. Shipped: user-facing request form on `/login`, admin review dashboard on `/admin/recovery`, and an automated `mergeAccounts` action (via `merge_user_accounts` RPC) to transfer data from a lost account to a new one in a single transaction. | S–M | Wired into `src/app/auth/actions.ts` (submit) and `src/app/admin/recovery/actions.ts` (review/merge). |
| ✅ | **Moderation audit log** | DONE (1 Sep 2026). Every moderator action logged in `moderation_actions` (actor + timestamp), shown as a per-report history trail on `/admin`. Also shipped admin content moderation: remove post/comment (soft-delete) and suspend/unsuspend users. | S | `moderation_actions` table + `logModerationAction` fail-open helper; `moderation-actions.ts`; inline `<details>` history + action buttons on `/admin`. |
| ✅ | **Appeal mechanism** | DONE (Sept 2026). Structured appeal flow allowing users to contest moderation actions, with a review queue on `/admin`. | S–M | `appeals` table + appeal submission form + admin review interface. |
| ✅ | **Session management** | DONE (Oct 2026). Active session list and "log out of all other devices" functionality. Preserves the current session while revoking all others. Integrated into Profile → Privacy & data. | S | `getUserSessions`, `revokeAllSessions` (`src/features/sessions/actions.ts`), `SessionList` component. |
| ✅ | **Affiliation trust (grade, don't gate)** | DONE (4 Sep 2026). Affiliations were unverified free text — a forger typed "SAP" and was inside the cluster. Now graded, not gated: two tiers (T0 self-claimed → T1 community-verified) via **member vouching** (same-org, no era-overlap), a hidden `can_vouch` capability anchored to **admin-seeded roots** (via an `@`-search picker on `/admin`), vouch-on-connect + vouch-from-profile UX, a self-reported/confirmed affiliation badge, vouch-weighted discovery ranking, the **Kalam T1 gate** on intent-typed posts (behind a one-line flag), and a **verified badge** next to names everywhere (derived from ≥1 T1 affiliation). Rejected: document upload / domain email / LinkedIn match / a 3rd tier / era-overlap gate. | L | ~13 commits, 6 migrations (`20260904140000`–`190000`). **Live activation DONE (18 Sep 2026):** verified roots are seeded in `/admin` (2 T1 affiliations, 2 `can_vouch` profiles, first counted vouch live) — the verified badge shows and Ask/Offer/Share is unlocked for T1 authors. See `docs/features/affiliation-trust-plan.md` + ARCHITECTURE decisions log. |
| ✅ | **Re-reporting a repeat offender** | DONE (1 Sep 2026). Was: `reports` unique index on `(reporter_id, target_id)` blocked a reporter from ever filing again against the same target. Fixed by scoping uniqueness to open reports — partial unique index `where status='pending'` — so a resolved report no longer blocks a fresh one, and it resurfaces on `/admin`. Each report stays its own row. | S | Migration `20260901160000_reports_reopen.sql`; app code unchanged (23505→already_reported now fires only while pending). |
| ✅ | **Admin Vattam management** | DONE (4 Sep 2026). Implemented full CRUD for Vattams via the Admin Dashboard, including automated slug generation and topic tag/chip management. | S | Shipped: `vattamActions.ts`, `VattamTable`, `VattamForm`, and `VattamDialog`. |

---

## Bucket 2 — Deepen the core value proposition

Kaenmai's thesis is *affiliation → meaningful reconnection → knowledge/
mentorship*. The app lets people connect, but the "knowledge/mentorship payoff"
is under-delivered. These make the core promise land harder.

| Pri | Item | Why it matters | Effort | Notes |
|-----|------|----------------|--------|-------|
| ✅ | **Vattam-scoped feeds ("Kalam")** | DONE (31 Aug 2026). Each Vattam has a Kalam surface: intent-typed posts (Ask/Offer/Share), hard affiliation gate, reciprocal-intent ranking, people-first. Not a Facebook group. See ARCHITECTURE "Kalam" section. | M | Shipped: `vattam_feed` RPC, `intent` on posts, composer selector, Kalam section on `/discovery/[slug]`. |
| ✅ | **Online presence** | DONE (3 Sep 2026). Green/amber presence dot (online / away, offline hidden) on the person profile, Vattam cards, messaging list + thread, connections list, People search, and the notification bell. Poll-derived from one overwritten `last_active_at` (no history), with a reciprocal per-user privacy toggle. Deliberately not on the feed (async content). See ARCHITECTURE "Online presence" entries. | S–M | Shipped: `last_active_at`/`presence_enabled` on `profiles`, `resolvePresence` (`src/lib/presence.ts`), heartbeat on the 20s count poll, `PresenceToggle` in Profile → Privacy & data. |
| ✅ | **New Vattam list + `##topic` tagging** | DONE (4 Sep 2026). Replaced the 10 hobby/mixed circles with 10 curated themes (Entrepreneurship, Technology, Career, Leadership, Philosophy, Science, Arts, Books, Sports, Culture), each with a `topics` catalogue — existing members/posts migrated by rename-in-place + union-merge. Added `##topic` post tagging: a topic resolves to its parent Vattam (lands in that Kalam, no RPC change) and a `##` tag alone satisfies the mandatory-tag rule. Groundwork for topic-level matching. | M | `20260904120000_vattams_new_list.sql` (topics col, migration, `post_topics`); `extract-tags.ts`, `topic-tag-suggestion.ts`; composer/edit/actions/sanitize wiring. See ARCHITECTURE decisions log. |
| ✅ | **Stronger affiliation matching in discovery** | The graph knows "you both worked at SAP AND both want to learn AI" but discovery under-uses it. Surfacing richer "reasons to connect" is the differentiator. | M | **DONE (18 Sep 2026).** Both signals now ranked + surfaced: shared Vattams (3× in `value_score`, purple chips on `PersonCard`) and `want_to_learn` overlap (whole-word, case-insensitive match of interests against their learning goals; 5× per matched interest, gold chips + badge on `PersonCard`). `vattam_people` now ranks by shared-Vattam count. `post_topics` deliberately excluded as a person-ranking signal (a `##topic` post already lands in the parent Vattam's Kalam via `post_vattams`; raw topic co-occurrence is noise at alpha scale) — see decisions log. |
| 🔴 | **Profile richness for matching** | Mentorship/matching needs signal: "offering mentorship in X", "looking for a co-founder", etc. | S–M | ✅ DONE (16 Sep 2026). Implemented a three-phase approach: (1) UI Surface Area - added `SkillChip` and `MatchBadge` (gold spark) to Discovery and Kalam feeds; (2) Discovery Engine - modified `people_with_shared_affiliations` RPC to weight skill/interest overlap (Score = shared_orgs + 5 * matching_skills); (3) Type Sync - updated `SharedPerson` and `KalamPost` types to support `value_score`. |
| 🟢 | **Knowledge-graph / matching engine** | The documented long-term differentiator (mentors, jobs, co-founders). | L+ | The real moat; premature until there's traction and data. |

---

## Bucket 3 — Growth & scale (correctly deferred)

Don't build until there's traction — they add surface area and cost with no
validation benefit yet.

- User-suggested Vattams (moderated approval flow) — 🟢 M
- Vattam progress tracking / visual circle map — 🟢 M
- Communities (create/join/community feed/moderation) — 🟢 L
- Groups, events, jobs, creator profiles — 🟢 L each
- Recommendation engine — 🟢 L (needs the knowledge graph first)
- AI-powered search / community assistant — 🟢 L
- Mobile app (React Native + Expo) — 🟢 L (the PWA covers mobile for now)
- Multi-region infra / EU data residency — 🟢 L (Stage 3+ per README)

**Note**: These will be moved to `/docs/features/` in the next refactor.

---

## Recommended sequencing

1. ~~**Rate limiting**~~ — ✅ shipped (1 Sep 2026): per-user velocity limits on the five
   content-creating actions, counting recent rows in a sliding window (no new table). See
   ARCHITECTURE "Rate limiting by counting recent rows".
2. ~~**Vattam-scoped feeds**~~ — ✅ shipped as "Kalam" (31 Aug 2026), incl. match notifications.
3. ~~**Notification preferences + network-effect signal**~~ — ✅ shipped (31 Aug 2026):
   3 curated toggles + "someone from your past joined" (retention half of cold-start).
4. ~~**Account recovery**~~ — ✅ shipped (Sept 2026): Admin-assisted recovery flow with automated account merge.
5. ~~**Moderation audit log**~~ — ✅ shipped (1 Sep 2026), with admin content moderation
   (remove post/comment, suspend user). **Appeals** (✅ S–M) now shipped.
6. **Session management** (🟡 S) — quick, expected security nicety.
7. Then reassess based on what alpha users actually ask for.

Everything in Bucket 3 waits for traction signals.

### Deliberately deferred to post-alpha / commercial

- **Invite-a-colleague flow** — user-driven invitations. **Not for the current
  alpha:** it contradicts the admin-curated, invite-only gate (users would hand out
  access the admin is meant to control) and it raises the compliance surface the
  alpha deliberately keeps low — emailing/soliciting non-users pulls in anti-spam law
  (ePrivacy / CAN-SPAM / CASL) and non-user personal-data handling, moving Kaenmai
  from "non-commercial invite-only experiment" toward "a service that recruits users."
  Only reconsider if/when Kaenmai becomes a growth-oriented commercial product. The
  network-effect notification already covers the *retention* half of cold-start for
  the current model, with no new compliance surface.

---

## Non-functional loose ends (tracked separately)

- 3 `npm audit` "high" advisories — all one issue: `deepmerge-ts <8.0.0` (stack
  exhaustion on recursive object graphs), reached via `prisma → @prisma/config →
  deepmerge-ts@7.1.5`. **Deliberately left as-is.** It sits on the Prisma **CLI**
  config-loader path (`prisma generate` reading our own `prisma.config.ts`), not
  the `@prisma/client` runtime in `src/auth.ts` — no user-facing reach, no
  attacker-controlled input. `npm audit fix --force` "fixes" it by *downgrading*
  Prisma 7 → 6.12.0 (a major rollback of the session-table package), and a forward
  upgrade doesn't help either: `@prisma/config@latest` still ships `deepmerge-ts@7.1.5`.
  Revisit when Prisma bumps the transitive dep upstream (take it via a routine
  Prisma update); or, to silence sooner, pin `deepmerge-ts@^8` via npm `overrides`
  and re-run `prisma generate` + tests.
- Vercel skew-protection for the rare "Server Action not found" error on redeploys.
- Real Android device test for Web Push (implemented, unverified on Android).
- Bespoke message-thread loading skeleton (currently the generic one).
- ~~Populate the `/admin` invite list~~ — ✅ DONE (18 Sep 2026, 8 invites; gate closed again).

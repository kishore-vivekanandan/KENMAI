# Kaenmai — Data Model & PostgREST Embed Reference

This document captures the meaning of the data model and provides a technical reference for foreign keys and PostgREST embeds. The **enforcement** is `src/lib/database.types.ts` (generated from the live DB with `npm run gen:types`); the Supabase clients are typed with it, so a wrong query or embed name is a compile-time error. When this doc and the generated types disagree, regenerate the types and fix this doc.

---

## Data Model Meaning

Full entity chain:
`authjs_users → profiles → affiliations → organizations → follows → connection_requests → posts → comments → reactions → conversations → messages → notifications → vattams → vattam_members → profile_skills`

### Auth.js Session Tables (managed by Prisma)

- **authjs_users** — Auth.js user identity (id = UUID, email, name, image). 1:1 with `profiles`.
- **authjs_accounts** — linked OAuth providers per user (Google, LinkedIn). Multiple accounts per user supported for account linking.
- **authjs_sessions** — active browser sessions with expiry. Used to identify and revoke specific device sessions.
- **authjs_verification_tokens** — tokens for email verification / password reset.

### Core Entities

- **profiles** — 1:1 with `authjs_users`. Display name, headline, avatar, location, bio, verification status. `id` is `text` (matches Auth.js UUID). Auto-created by the Auth.js `session` callback on first login. Additional columns:
  - `account_status text` — `'active'` (default), `'deletion_pending'`, or `'suspended'` (admin-set; suspended users are blocked from the app via `guardDeletionPending` and hidden from everyone else — feed/discovery/search RPCs filter `account_status = 'active'`, and the profile page, `@`-mentions, connections/following lists, messaging (conversation list/thread, send, start), and individual post/comment views (`getPost`/`getPublicPost` 404, `getComments` drops them) all exclude suspended users. A suspended user can still see their own posts.)
  - `deletion_requested_at`, `scheduled_deletion_at` — soft-delete timestamps (30-day grace period)
  - `age_verified_at timestamptz` — timestamp of 18+ checkbox confirmation at `/onboarding/age`
  - `onboarded_at timestamptz` — set when the user dismisses the first-run welcome step ("I'll do this later" at `/onboarding/welcome`); once set, the step never shows again (adding an affiliation also permanently clears the step)
  - `profile_visibility text` — `'public'` (default) or `'connections_only'` (hides bio/skills/Vattams from non-connections)
  - `notify_interactions`, `notify_kalam`, `notify_network boolean` — notification preference toggles (default true), one per category. Enforced at delivery.
- **organizations** — canonical entities users affiliate with: companies, universities, schools, communities, sports. De-duplicated via `find_or_create_organization()` RPC so overlaps are computable (everyone who types "SAP" maps to one org row).
- **affiliations** — the core primitive. `(profile_id, organization_id, role, started_on, ended_on)`. A user's history of past (and present) belonging. Dates stored as `date` type; accepts `YYYY-MM` input (coerced to first of month).
- **follows** — directed, instant follow edge. Capped at **1,000** per user. Follows and connections are **independent** — disconnecting does not remove follows. A user can follow someone they are not connected to and vice versa.
- **connection_requests** — mutual explicit requests with optional note. `pending → accepted / declined`. Capped at **150 connections** per user. Enforced by DB trigger with row-level locking.
- **posts** — rich text content authored by a profile. Body stored as HTML (TipTap output) or plain text (legacy). Sanitized on write (server action) and read (post-card). Optional `vattam_id` FK — tags a post to an interest circle. The `feed()` RPC LEFT JOINs `vattams` and returns `vattam_name`, `vattam_emoji`, `vattam_slug` for tagged posts. `removed_at / removed_by / removed_reason` — admin soft-delete (moderation); all read paths filter `removed_at is null`. (Author self-delete remains a hard delete.)
- **comments** — replies to posts (HTML via TipTap, supports `@` mentions). Sanitized the same way as posts. Same `removed_at / removed_by / removed_reason` admin soft-delete as posts.
- **reactions** — typed reactions on posts: like / celebrate / insightful / support.
- **post_topics** — which curated topic(s) a post was tagged with via `##topic`, plus the parent Vattam. `(post_id, vattam_id, topic)` PK. A `##topic` tag also writes the parent's `post_vattams` row (done in `createPost`), so the post enters that Vattam's Kalam with no RPC change; `post_topics` records the specific topic for display and future matching. Service-role writes; RLS world-read, author-gated write, `revoke ... from anon, authenticated`.
- **conversations** — one row per accepted-connection pair (canonical order enforced by trigger).
- **messages** — 1:1 direct messages within a conversation.
- **notifications** — per-profile activity feed. Types: `follow`, `connection_request`, `connection_accepted`, `post_reaction`, `post_comment`, `direct_message`, `post_mention`, `kalam_match`, `affiliation_joined`. `direct_message` notifications store the **message id** in `entity_id` (not conversation id); resolving to conversation requires a join through `messages`. `post_mention` and `kalam_match` store the post id; `affiliation_joined` stores the joiner in `actor_id` (routed to `/people/{actor}`, not by entity).
- **vattams** — curated interest circles (app-owner seeded, not user-created). Fields: `name`, `slug` (unique), `description`, `emoji`, `disclaimer`, `topics text[]`. Eleven circles: Entrepreneurship, Technology, Career, Leadership, Philosophy, Science, Arts, Books, Sports, Culture, Social Impact (added later via the admin Vattam CRUD). `topics` is the curated set of covered topics per circle (e.g. Entrepreneurship → Startups, Founders, SaaS, …), shown as chips on the detail page and tagged in posts via `##topic`. `disclaimer text` is nullable — an optional advice caveat shown as fine print on the Vattam detail page only (populated for Entrepreneurship and Sports; see the decisions log).
- **vattam_members** — a user's membership in a Vattam. `can_help_with text[]` (free-form tags), `availability text[]` (CHECK: subset of `{questions, mentorship, coffee_chat}`), `here_to_learn boolean` (derived — set true when `want_to_learn` is non-empty), `want_to_learn text` (free-form: what the member wants to learn in this Vattam). Unique on `(profile_id, vattam_id)`. Upsert pattern: joining again updates availability without duplication.
- **profile_skills** — 1:1 extension of profiles. `skills text[]` (what they know) and `interests text[]` (what they want to know), both free-form comma-split on the client. Omitted if empty (no row created until first save). Used as the primary signal for "Value-Based Matching" in discovery and laest feeds.
- **blocks** — `(blocker_id, blocked_id)` unique pair. Bidirectional enforcement: both parties excluded from each other's feed, discovery, Vattam lists, and messaging.
- **reports** — user-submitted content/user reports. `target_type` (`post`/`comment`/`user`), `target_id`, `reason` (spam/harassment/misinformation/inappropriate/other), `details` free-text, `status` (`pending`/`reviewed`/`actioned`/`dismissed`). Admin dashboard at `/admin`.
- **push_subscriptions** — one row per device per user for Web Push. `(profile_id text, endpoint text unique, p256dh, auth, user_agent)`. Written/read server-side only via the service role; RLS denies all direct access. Dead endpoints (404/410 from the push service) are pruned on send.
- **app_config** — server-side runtime key/value config (`push_dispatch_url`, `push_dispatch_secret`). Seeded out-of-band (not in a migration) so the secret is never in git. Read only by the `dispatch_push_notification` trigger. RLS denies all direct access.
- **invites** — the Alpha allowlist backing the invite gate, managed from `/admin`. `(email text unique, added_by, created_at)`. Empty table = open access; non-empty restricts sign-in/sign-up to listed emails (case-insensitive). Read by `isInvited` via the service role; RLS denies all direct access. Replaced the old `KAENMAI_INVITE_EMAILS` env var.
- **moderation_actions** — append-only audit log of moderator actions. `(id, actor_id text, action text, target_type text, target_id text, report_id uuid null, detail text null, created_at)`. `action` ∈ report_reviewed/actioned/dismissed · post_removed/restored · comment_removed/restored · user_suspended/unsuspended · invite_added/removed. Written by every admin action via `logModerationAction` (best-effort, fail-open); surfaced as a per-report history trail on `/admin`, matched by `report_id` OR by `(target_type, target_id)`. The trail's newest-first order also drives the reversible action buttons (Remove↔Restore, Suspend↔Unsuspend). Service-role only; RLS denies all direct access.

### Supabase Storage

| Bucket | Public | Max size | Allowed types |
|--------|--------|----------|---------------|
| `avatars` | Yes | 5 MB | image/jpeg, image/png, image/webp, image/gif |

One file per user: path = `{userId}` (no extension). Upsert on re-upload.
RLS: public read, authenticated write only to own file (`name = auth.uid()`).
Avatar URLs stored in `profiles.avatar_url` with a `?t={timestamp}` cache-bust suffix on upload.

### Network Limits

| Resource | Limit | Enforcement |
|----------|-------|-------------|
| Connections | 150 | `respond_to_connection_request()` RPC with row lock |
| Following | 1,000 | `enforce_following_limit()` trigger |

### Row Level Security

RLS is enabled on all tables. Since the service role key is used server-side, RLS functions as a safety net rather than the primary enforcement layer. All tables have minimal `world_read` policies. Write access is enforced in application code via Auth.js session checks.

### Identity Column Types

All user-identity columns (`profiles.id`, `author_id`, `profile_id`, `follower_id`, etc.) are `text` type — not `uuid`. This allows Auth.js UUIDs and any future auth provider IDs to be stored without type conflicts. The `authjs_users.id` column generates UUIDs via `gen_random_uuid()::text`.

---

## ER Diagram (Foreign Keys)

Every relationship below is derived from the `Relationships` metadata in the
generated types (authoritative). `profiles.id` = `authjs_users.id` (1:1; see [docs/architecture/auth.md](./docs/architecture/auth.md)). All identity columns are `text`.

```mermaid
erDiagram
    authjs_users     ||--o| profiles              : "same id (1:1)"
    authjs_users     ||--o{ authjs_accounts        : userId
    authjs_users     ||--o{ authjs_sessions        : userId

    profiles         ||--o{ affiliations           : profile_id
    organizations    ||--o{ affiliations           : organization_id
    affiliations     ||--o{ vouches                : subject_affiliation_id
    profiles         ||--o{ vouches                : voucher_id
    organizations    ||--o{ vouches                : organization_id

    profiles         ||--o| profile_skills         : profile_id
    profiles         ||--o{ follows                : "follower_id / followee_id"
    profiles         ||--o{ connection_requests    : "requester_id / addressee_id"
    profiles         ||--o{ conversations          : "participant_a / participant_b"
    profiles         ||--o{ messages               : sender_id
    profiles         ||--o{ blocks                 : "blocker_id / blocked_id"

    profiles         ||--o{ posts                  : "author_id (+ removed_by)"
    posts            ||--o{ comments               : post_id
    profiles         ||--o{ comments               : "author_id (+ removed_by)"
    posts            ||--o{ reactions              : post_id
    profiles         ||--o{ reactions              : profile_id

    posts            ||--o{ post_vattams           : post_id
    vattams          ||--o{ post_vattams           : vattam_id
    posts            ||--o{ post_topics            : post_id
    vattams          ||--o{ post_topics            : vattam_id
    vattams          ||--o{ vattam_members         : vattam_id
    profiles         ||--o{ vattam_members         : profile_id

    profiles         ||--o{ notifications          : "recipient_id / actor_id"
    profiles         ||--o{ push_subscriptions     : profile_id
    profiles         ||--o{ reports                : reporter_id
    reports          ||--o{ moderation_actions     : report_id
    profiles         ||--o{ moderation_actions     : actor_id
    profiles         ||--o{ invites                : added_by
```

**Standalone (no FK to the above):** `app_config` (runtime k/v),
`authjs_verification_tokens`.

---

## PostgREST Embed Cheat-sheet (read before writing an embedded select)

**The rule that bit us:** a PostgREST embedded select names the relationship after
the **foreign table**, *not* the FK column and *not* a singular guess. An unknown
relationship name errors the **entire** `.select()` at runtime (and now at compile
time — the typed client rejects it).

- ✅ `post_vattams ( vattams (id, name, ...) )` — embed name is the table `vattams`.
- ❌ `post_vattams ( vattam (...) )` — no relationship named `vattam`; whole select errors.
- To rename the returned key, **alias**: `vattam:vattams(*)` → result key is `vattam`.
- When a table has **two FKs to the same table** (e.g. `posts.author_id` and
  `posts.removed_by` both → `profiles`), disambiguate with the **FK constraint
  name**: `author:profiles!posts_author_id_fkey (...)`.

| Want to embed… | From table | FK column | Correct embed |
|---|---|---|---|
| a post's Vattam tags | `post_vattams` | `vattam_id` → `vattams` | `post_vattams ( vattams (...) )` or `vattam:vattams(...)` |
| a post's topic tags | `post_topics` | `vattam_id` → `vattams` | `post_topics ( vattams (...) )` |
| a post's author | `posts` | `author_id` → `profiles` | `author:profiles!posts_author_id_fkey (...)` |
| a comment's author | `comments` | `author_id` → `profiles` | `author:profiles!comments_author_id_fkey (...)` |
| an affiliation's org | `affiliations` | `organization_id` → `organizations` | `organizations (name, kind)` |
| a member's Vattam | `vattam_members` | `vattam_id` → `vattams` | `vattams (name, slug)` |
| a connection's people | `connection_requests` | `requester_id` / `addressee_id` → `profiles` | `requester:profiles!connection_requests_requester_id_fkey(...)`, `addressee:...addressee_id_fkey(...)` |

**Columns with NO declared FK** (cannot be embedded — query the target table
explicitly instead): `reactions.post_id`, `comments.post_id`,
`messages.conversation_id`, `notifications.entity_id`. `entity_id` in particular is
polymorphic (message id / post id / comment id by `entity_type`) — resolve it with
an explicit lookup, never an embed (see [docs/architecture/decisions.md](./docs/architecture/decisions.md) "Notification `entity_id`…").

---

## Keeping this accurate

- **After any migration:** run `npm run gen:types` and commit
  `src/lib/database.types.ts` in the **same change** as the migration. The pre-push
  hook runs `npm run check:types-fresh` and blocks a stale types file (best-effort;
  skips offline).
- Update the diagram / cheat-sheet here when you add a table or FK.
- The generated types are the source of truth for *mechanics* (columns, FK names).

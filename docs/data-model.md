# Kaenmai — Data Model & PostgREST Embed Reference

This is the **human map** of the schema and its foreign keys. The **enforcement**
is `src/lib/database.types.ts` (generated from the live DB with
`npm run gen:types`); the Supabase clients are typed with it, so a wrong query or
embed name is a compile-time error. When this doc and the generated types disagree,
regenerate the types and fix this doc.

> **Why this file exists.** `ARCHITECTURE.md` explains *what each table means*. It
> did not record *foreign-key wiring* or *PostgREST embed relationship names* — and
> guessing an embed name (`vattam` instead of `vattams`) shipped a silently-broken
> feature. This file closes that gap. See the "PostgREST embed cheat-sheet" below.

---

## ER diagram (foreign keys)

Every relationship below is derived from the `Relationships` metadata in the
generated types (authoritative). `profiles.id` = `authjs_users.id` (1:1; see
ARCHITECTURE "Authentication architecture"). All identity columns are `text`.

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
`authjs_verification_tokens`. See ARCHITECTURE for column-level detail on every
table.

---

## PostgREST embed cheat-sheet (read before writing an embedded select)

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
an explicit lookup, never an embed (see ARCHITECTURE "Notification `entity_id`…").

---

## Keeping this accurate

- **After any migration:** run `npm run gen:types` and commit
  `src/lib/database.types.ts` in the **same change** as the migration. The pre-push
  hook runs `npm run check:types-fresh` and blocks a stale types file (best-effort;
  skips offline).
- Update the diagram / cheat-sheet here when you add a table or FK.
- The generated types are the source of truth for *mechanics* (columns, FK names);
  ARCHITECTURE is the source of truth for *meaning* (what a table is for).

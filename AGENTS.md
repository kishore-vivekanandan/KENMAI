# AGENTS.md — Operating Contract for Kaenmai (KENMAI)

This file is the durable contract for working in this repo. Read it first, every
session. It is intentionally short — it points to the canonical docs rather than
duplicating them, so there is one source of truth.

---

## 0. Start-of-session protocol (do this before any work)

When context is fresh or a new session begins, **read the project docs first** to
pick up prior learnings and decisions — do not start from a blank slate:

1. `README.md` — what the product is, the stack, env vars, repo status.
2. `ARCHITECTURE.md` — the data model, auth architecture, RPCs, and especially the
   **"Learnings & decisions log"** (~40 entries near the end). Most gotchas you
   will hit are already solved and explained there.
3. `docs/roadmap.md` — what's shipped, what's next, what's deliberately deferred.
4. `docs/product-assessment.md` — product/UX state and the open validation risks.
5. `docs/pwa-push-plan.md` — Web Push / PWA design and activation runbook.
6. `docs/data-model.md` — FK map (ER diagram) + PostgREST embed cheat-sheet. Read
    before writing any embedded `.select()`; `src/lib/database.types.ts` enforces it.
7. `src/features/README.md` — the feature-module layout convention.

Also honor the auto-memory index at
`~/.claude/projects/-Users-d065740-code-workspace-KENMAI/memory/MEMORY.md`.

If a doc and the code disagree, trust the code and fix the doc.

---

## 1. Non-negotiables (these override convenience)

1. **Never assume. Ask.** If a requirement, approach, or trade-off is unclear,
   stop and ask a follow-up question — do not guess and build. A wrong assumption
   costs more than a question.
2. **Run the full test suite locally for every change** (feature, fix, anything)
   before considering it done: `npm test`. No regression ships. If tests fail,
   say so plainly and fix them — never mark work complete with a red suite. Add
   tests for new behavior and a regression test for every bug fixed (see the
   testing rules in `.claude/rules/testing.md`). A local `pre-push` git hook
   enforces this automatically — it runs `npm test` (blocks if red) and then
   `npm run check:types-fresh` (blocks if `src/lib/database.types.ts` is stale vs
   the live schema; best-effort, skips offline). The hook lives in
   `.git/hooks/pre-push` (not version-controlled, so recreate it on a fresh clone —
   see the ARCHITECTURE learnings entry "pre-push hook blocks pushing a red test
   suite"). Emergency bypass: `git push --no-verify`.
3. **Log every learning, challenge, and key decision back to the docs.** The
   living record is the **"Learnings & decisions log" in `ARCHITECTURE.md`** (and
   `docs/roadmap.md` for scope/priority changes). Anything non-obvious you
   discover, work around, or decide → add an entry there in the same change, in
   the existing format (`### <the learning>` + why). Future sessions rely on this.
4. **Push to `origin/main` when a task is complete** so Vercel picks it up and
   deploys. Commit in logical units first (see `.claude/rules/git-commits.md`),
   then push. Confirm the push succeeded.
5. **Apply DB migrations before (or with) the deploy that needs them — ask first,
   then apply; never leave them pending.** Code and schema deploy together: the
   moment a change adds a migration that its own code paths depend on (a new
   column a query `select`s, a new RPC/return-type, a new table), the code will
   throw the instant it hits the live DB without that migration — e.g. a query
   that does `if (error) throw error` surfaces as the app's error boundary
   ("Something went wrong" / React #441) on the affected page. Do **not** assume
   the app is "safe pre-migration" unless every new read path is verified
   fail-soft. So: when a task includes a migration, **proactively apply it as part
   of shipping** — but because this writes to the live database, **first ask the
   user for explicit confirmation**, showing what will run (`supabase migration
   list --linked` to confirm only the intended files are pending). On approval:
   `set -a; source .env.local; set +a` then `supabase db push --linked`, and
   verify (catalog/`information_schema` check for columns/tables; §3 RLS check for
   new tables). Never mark a schema-dependent task "done" with its migration still
   unapplied.
6. **No browser → Supabase calls, ever.** All client data flows through Next.js
   `/api/*` routes or server actions. Corporate DNS (Cisco Umbrella) blocks
   `*.supabase.co`. This is the #1 architectural rule — see the "Browser data
   fetching rule" section in `ARCHITECTURE.md`.

---

## 2. Auth & data-access invariants (read before touching auth or the DB)

Full detail is in `ARCHITECTURE.md` → "Authentication architecture". The load-bearing facts:

- **Two identity systems coexist.** Auth.js (`authjs_*` tables) owns ALL sessions
  (OAuth *and* email/password). Supabase Auth (`auth.users`) is ONLY a password
  store. `session.user.id` = `authjs_users.id` = `profiles.id`.
- **All DB access is server-side via the service role key** (`SUPABASE_SERVICE_ROLE_KEY`,
  see `src/lib/supabase/server.ts`). The service role bypasses RLS. The anon key
  is public and must never be trusted for table access.
- **All RPCs take an explicit `p_user_id text`** — `auth.uid()` returns NULL under
  the service role key.
- **RLS policies on text columns must cast `(select auth.uid())::text`** — implicit
  cast fails in `with check`.
- **`CREATE OR REPLACE FUNCTION` fails when the return type changes** — use
  `DROP FUNCTION IF EXISTS` + `CREATE FUNCTION`.

---

## 3. Security: RLS after Prisma migrations (a real gotcha, do not skip)

The four Auth.js tables (`authjs_users`, `authjs_accounts`, `authjs_sessions`,
`authjs_verification_tokens`) are created by **Prisma / `@auth/prisma-adapter`**,
which runs **outside `supabase/migrations/`**. Every table defined in
`supabase/migrations/` has RLS enabled (see `20260826150000_rls_audit_fixes.sql`),
but Prisma-created tables silently miss that convention.

On 2026-09-02 this caused two critical Supabase advisories: those tables had RLS
**off** and the `anon` role held full CRUD, exposing session/OAuth tokens via the
public anon key. Fixed in `20260902100000_rls_authjs_tables.sql`.

**After ANY Prisma migration that adds a table** (or any new public table created
outside `supabase/migrations/`):

1. Run the RLS catalog check against the linked remote (source env from `.env.local`
   for `SUPABASE_DB_PASSWORD`, then `supabase db query --linked --file <file>`):
   ```sql
   select c.relname, c.relrowsecurity
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
   order by c.relrowsecurity, c.relname;
   ```
2. Any new table must show `relrowsecurity = true`. If not, add a migration:
   `alter table public.<t> enable row level security;` and
   `revoke all on public.<t> from anon, authenticated;`.
3. Confirm no `anon`/`authenticated` grants remain via
   `information_schema.role_table_grants`.

Context: Supabase's legacy "auto-expose new tables" default (documented as
deprecated in `supabase/config.toml`, removed 2026-10-30) grants `anon` full CRUD
on any new public table — so this check matters most before that date.

---

## 4. Working conventions

- **Coding rules** live in `.claude/rules/` (naming, functions, comments,
  error-handling, testing, refactoring, git-commits, code-review, performance,
  dependencies). Read the relevant one before that kind of work. Meta-rule: match
  the surrounding code; smallest change that solves the problem; no speculative
  generality.
- **Feature modules** are vertical slices under `src/features/<feature>/` (UI +
  server actions + queries + types colocated). Promote to `src/components` or
  `src/lib` only when a second feature needs it. See `src/features/README.md`.
- **Tests** are Vitest + RTL in `src/__tests__/{unit,integration,components}/`,
  all mocked (no external services). Use the "thenable-self" Supabase mock pattern
  for new server actions / API routes. CI runs them on every PR and push to `main`.
- **Migrations** live in `supabase/migrations/`, applied with
  `supabase db push --linked` (env sourced from `.env.local`). Follow the existing
  file conventions (`public.` prefix, RLS enabled, a comment explaining *why*).
- **DB types & PostgREST embeds.** `src/lib/database.types.ts` is generated from the
  live schema (npm run gen:types) and the Supabase clients are typed with it, so 
  wrong columns and wrong embed names fail tsc. Two rules follow:
  1. **After any migration, run `npm run gen:types` and commit the result in the same 
     change.**  The pre-push hook runs `npm run check:types-fresh` and blocks a stale 
     types file (best-effort — skips offline). CI can't run it (no DB creds).
  2. **Never guess a PostgREST embed relationship name** — it follows the foreign 
     table, not the FK column, not a singular guess (`post_vattams ( vattams … )`, 
     not `vattam`). Copy from a working query or alias explicitly 
     (`alias:table(...)`; two FKs to one table → `alias:table!fk_constraint(...)`). 
     Run `npx tsc -p tsconfig.json --noEmit` before assuming a query is correct — a 
     green *test* suite won't catch this (the mock doesn't resolve relationships).
     The FK map + cheat-sheet is `docs/data-model.md`.
- **`CLAUDE.md` is exact copy of these intructions for other AI tools. Always update
  any changes in both places. 

---

## 5. Definition of done (checklist for any change)

- [ ] Requirements were clear (or clarified by asking) — no unverified assumptions.
- [ ] `npm test` is green locally.
- [ ] New behavior has tests; every bug fix has a regression test.
- [ ] Learnings / decisions / challenges logged to `ARCHITECTURE.md` (and
      `docs/roadmap.md` if scope changed).
- [ ] Committed in logical units with a clear message.
- [ ] Pushed to `origin/main` (Vercel deploys from it); push confirmed.

## 6. Self-Improving AGENTS.md

- This .md file should act as a self-learning, self-improving instructions to Claude.
- Every new learnings, any improvements should land (appropriately in relevant docs) 
or in this .md file, so to continously get better and support the owner.

## Completion and stopping rules

Once the user's requested task is complete, STOP.

Do not create summary documents, verification documents, status documents,
or other artifacts unless the user explicitly requested them.

Do not create additional files merely to document or prove that the work
was completed.

Validation should be limited to the minimum checks needed to establish
that the acceptance criteria are satisfied.

After:
1. implementing the requested change,
2. running the relevant validation/tests, and
3. confirming there are no concrete failures,

consider the task complete.

Do not perform another verification pass unless the previous verification
identified a concrete problem.

Do not expand the scope of the task on your own.

Never turn "verify the work" into creating documentation about the
verification.

## HARD STOP RULE

Before every tool call, ask:

"Does this action directly contribute to completing the user's requested task?"

If NO:
- Do not perform the action.
- Finish the task.

After successful validation:
- Do not inspect the same thing again.
- Do not create documentation.
- Do not create verification artifacts.
- Do not perform another test unless the previous test failed.
- Respond that the task is complete.
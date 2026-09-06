#!/usr/bin/env bash
#
# check-types-fresh.sh — fail if src/lib/database.types.ts is stale.
#
# Regenerates the Supabase types to a temp file and diffs against the committed
# copy. A diff means a migration changed the schema but `npm run gen:types` was
# not re-run and committed — exactly how database.types.ts silently drifts from
# the live DB (the enforcement it provides is only as good as its freshness).
#
# BEST-EFFORT: needs DB connectivity (`supabase ... --linked` + SUPABASE_DB_PASSWORD
# from .env.local). Skips gracefully (exit 0, warning) when the CLI is absent,
# .env.local is missing, or generation fails (offline). CI cannot run this — CI has
# no DB creds and mocks all Supabase; the git pre-push hook is where it belongs.

set -u

repo_root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$repo_root" || exit 0

committed="src/lib/database.types.ts"

if ! command -v supabase >/dev/null 2>&1; then
  echo "check:types-fresh: supabase CLI not found — skipping (not blocking)." >&2
  exit 0
fi
if [ ! -f "$committed" ]; then
  echo "check:types-fresh: $committed missing — skipping (not blocking)." >&2
  exit 0
fi
if [ -f .env.local ]; then
  set -a; . ./.env.local; set +a
fi

tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

if ! supabase gen types typescript --linked > "$tmp" 2>/dev/null || [ ! -s "$tmp" ]; then
  echo "check:types-fresh: could not reach the linked DB (offline?) — skipping (not blocking)." >&2
  exit 0
fi

if diff -q "$committed" "$tmp" >/dev/null 2>&1; then
  echo "check:types-fresh: database.types.ts is up to date." >&2
  exit 0
fi

echo "" >&2
echo "check:types-fresh: database.types.ts is STALE — the live schema differs." >&2
echo "  Run 'npm run gen:types' and commit the result (same change as the migration)." >&2
echo "  Bypass in a genuine emergency with 'git push --no-verify'." >&2
exit 1

# Deployment Process

Kaenmai deploys to **Vercel** and uses **Supabase** for the database.

## Deployment Workflow
1. **Push to `origin/main`** (Vercel triggers build)
2. **Apply Supabase migrations**: `supabase db push --linked`
3. **Verify**: Check `information_schema` for RLS and table structure

## Environment Variables
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_DB_PASSWORD`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`

## Commands
```bash
# Apply migrations
set -a; source .env.local; set +a
supabase db push --linked

# Verify RLS
psql -c "\dv+ public.*"
```

## Notes
- **No browser → Supabase calls** (all data flows through Next.js API routes)
- **Pre-push hook** blocks commits with failing tests or stale `src/lib/database.types.ts`
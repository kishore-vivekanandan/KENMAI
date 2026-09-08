# Browser Data Fetching Rule

## ⚠️ Mandatory Rule

> **Client Components (`"use client"`) must NEVER import from `@/lib/supabase/client` or call `supabase.co` directly.**

### Why this rule exists
Corporate networks (and some ISPs) use DNS security filters (e.g. Cisco Umbrella) that intercept or block connections to `*.supabase.co`. This breaks any browser-to-Supabase call. It also leaks implementation details (Supabase project URL) to users.

### The Rule in Practice
- ✅ **Server Components, Server Actions, API routes** → use `createClient()` from `@/lib/supabase/server`.
- ✅ **Client Components** → use `fetch("/api/...")` to call your own Next.js API routes.
- ❌ **Client Components** → never `import { createClient } from "@/lib/supabase/client"`.
- ❌ **Client Components** → never call `supabase.from(...)`, `supabase.rpc(...)` etc. directly.

**This rule applies to file uploads too.** Avatar uploads go to `/api/profile/avatar` (a Next.js API route), which then uploads to Supabase Storage server-side. The browser never touches `supabase.co` — not even for storage.

### Current Browser-Safe API Routes
All routes below are hosted on `kaenmai.vercel.app`:

| Route | Purpose |
|-------|---------|
| `GET /api/notifications/count` | Unread bell + message badge counts (polled every 20s) |
| `GET /api/notifications` | Full notification list for bell panel |
| `GET /api/messages?conversation_id=` | Message thread polling (every 5s) + side panel load |
| `GET /api/conversations` | Conversation list with current `has_unread` state (refreshed when badge changes) |
| `GET /api/mentions?q=` | Mention autocomplete — returns accepted connections only |
| `GET /api/search/typeahead?q=` | Navbar search dropdown |
| `GET /api/search/org-members?org_id=` | Org member expansion in search results |
| `GET /api/organizations/search?q=&kind=` | Affiliation autocomplete |
| `POST /api/profile/avatar` | Avatar image upload → Supabase Storage |
| `POST /api/push/subscribe` | Store this device's Web Push subscription |
| `POST /api/push/unsubscribe` | Remove this device's Web Push subscription |
| `POST /api/push/dispatch` | Send a push for a new notification — invoked by a Postgres trigger via `pg_net`, not the browser; guarded by a shared secret |

The browser's Web Push subscription talks to the *browser's own push service* (`fcm.googleapis.com` / `web.push.apple.com`), never to `supabase.co` — so push does not break the no-browser→Supabase rule. The only new browser→server call is `POST /api/push/subscribe`, on the app's own domain.

When adding new client-side data fetching, always add a new `/api/*` route rather than importing the Supabase client into a Client Component.

# Plan: Installable App Icon + Home-Screen Push Notifications

**Status:** Proposed — for review. No functional code changes have been made.
**Author context:** Kaenmai is live on Vercel (Next.js 16 + React 19), invite-gated
alpha. This plan adds (1) an installable home-screen app icon, (2) push notifications
on the phone lock/home screen, and (3) a numeric badge count on the app icon.

---

## Non-negotiable constraints (carried from the existing codebase)

1. **No browser → `supabase.co` calls, ever.** Corporate DNS filters (Cisco Umbrella)
   block `*.supabase.co`. This plan introduces **zero** new browser→Supabase calls.
2. **Don't break anything currently working.** Every part of this plan is *additive*.
   The existing polling, auth, RLS model, and — critically — the seven notification
   creation paths are left untouched.
3. **Service-role key stays server-side only.**

### Why the firewall rule is not at risk

Web Push routes the browser to the **browser's own push service**, not to your server
and not to Supabase:

| Connection | From → To | Blocked by Umbrella? |
|---|---|---|
| Service worker registration | browser → `kaenmai.vercel.app` | No (your domain) |
| Push subscription | browser → `fcm.googleapis.com` / `web.push.apple.com` | No (Google/Apple) |
| Save subscription token | browser → `POST /api/push/subscribe` (Vercel) | No (your domain) |
| Send a push | Vercel/Postgres → push service → Supabase (read tokens) | N/A — all server-side |

The **only** new browser→server call is `POST /api/push/subscribe`, which hits Vercel,
exactly like the existing `POST /api/profile/avatar`. The browser never touches
`supabase.co`.

---

## Platform reality (no assumptions)

| Capability | Android (Chrome) | iOS (Safari) |
|---|---|---|
| Add to Home Screen (app icon) | Auto install prompt | Manual: Share → Add to Home Screen |
| Web Push | Works | **Only if PWA is installed first**, iOS **16.4+**, permission granted |
| App-icon badge count | OEM/launcher-dependent (best-effort) | Via push payload while installed (16.4+); reliable-ish |

**Consequence:** Layer 1 (install) is a hard prerequisite for iOS push. iOS floor is
**16.4+** (agreed). Users below that, or who never install, keep working exactly as
today via polling — graceful degradation, nothing breaks.

---

## Layer 1 — Installable app icon (no backend, no DB, no existing-code change)

**Files added:**
- `public/manifest.webmanifest` — `name`, `short_name`, `theme_color` (#1E2A3B navy),
  `background_color`, `display: "standalone"`, `start_url: "/feed"`, `icons[]`.
- App icons: `icon-192.png`, `icon-512.png`, and a `icon-512-maskable.png`
  (Android adaptive icons crop non-maskable icons). Reuse existing `apple-icon.png`.
- `public/sw.js` — **minimal no-cache service worker** (chosen). It registers and
  (in Layer 2) handles `push`/`notificationclick`. It does **NOT** cache navigations
  or assets — every page load hits the network exactly as today. This eliminates the
  classic "PWA served me a stale page" failure mode entirely.
- A tiny `"use client"` registrar component mounted once in `src/app/layout.tsx`
  that calls `navigator.serviceWorker.register("/sw.js")` (guarded by feature
  detection; no-op where unsupported).

**Files edited (metadata only, non-behavioural):**
- `src/app/layout.tsx` — add `<link rel="manifest">` and Apple PWA meta tags
  (`apple-mobile-web-app-capable`, status-bar style). Purely additive `<head>` entries.

**Risk:** minimal. No data, no auth, no DB. The no-cache SW cannot serve stale content.
Fully reversible (delete the files, unregister the SW).

**Verify on device:** install on a real iPhone (Share → Add to Home Screen) and an
Android phone; confirm it opens standalone (no browser chrome) at `/feed`.

---

## Layer 2 — Web Push (the "someone tagged/messaged you" buzz)

### Audit finding that shapes this layer

Notification rows are created by **two paths**:

| Type | Created by | Location |
|---|---|---|
| `follow` | trigger `notify_on_follow` | DB |
| `connection_request` | trigger `notify_on_connection_request` | DB |
| `connection_accepted` | trigger `notify_on_connection_accepted` | DB |
| `post_reaction` | trigger `notify_on_reaction` | DB |
| `post_comment` | trigger `notify_on_comment` | DB |
| `direct_message` | trigger `notify_on_message` | DB |
| `post_mention` | **TypeScript** `notifyMentions()` (`src/features/posts/actions.ts`) | app |

**6 of 7 types are DB triggers.** Sending push from each server action would mean
duplicating recipient logic in ~7 places (and matching the `react` insert-only /
toggle semantics) — the exact "shotgun surgery" smell the repo's refactoring rule
warns against, and it edits code that currently works.

### Chosen architecture: Option C — trigger → Next.js dispatch route

One trigger on the `notifications` table (the single place *all* 7 types converge)
calls a Next.js route that sends the push via the `web-push` library.

```
INSERT into notifications (any of 7 types, by any path)
      │
      ▼  AFTER INSERT trigger  (net.http_post via pg_net — async, non-blocking)
POST /api/push/dispatch { notification_id }   [shared-secret header]
      │
      ▼  (Vercel, server-side)
load recipient's push_subscriptions from Supabase  →  web-push.sendNotification()
      │
      ▼
Google/Apple push service  →  user's phone  →  sw.js `push` handler shows notification
```

**Why C, given "don't break what works":** it **edits none** of the seven working
notification/action code paths. Push is entirely bolted on. If push fails, messaging /
follows / reactions are unaffected because their code never changed. `pg_net` is
async fire-and-forget — a dispatch failure never slows or rolls back the triggering
action.

**`pg_net` availability:** confirmed for Supabase Free. The project already enables
`pg_cron` the same way (`create extension if not exists pg_cron with schema extensions;`
in `20260826110000_account_deletion_cron.sql`). `pg_net` enables identically and is the
extension Supabase's own Database Webhooks are built on.

### New pieces

1. **VAPID keys** (generated once) → env vars: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `VAPID_SUBJECT` (mailto), plus `NEXT_PUBLIC_VAPID_PUBLIC_KEY` for the browser.
   Plus `PUSH_DISPATCH_SECRET` shared between the trigger and the dispatch route.

2. **Migration: `push_subscriptions` table** (follows repo conventions — `text`
   identity columns, RLS enabled as safety net, service-role-only writes):
   ```
   id, profile_id text (FK profiles), endpoint text unique,
   p256dh text, auth text, user_agent text, created_at timestamptz
   ```
   One row per device. RLS: no world access; server-side (service role) only.

3. **Migration: enable pg_net + the dispatch trigger**
   `create extension if not exists pg_net with schema extensions;`
   `AFTER INSERT ON notifications` → `net.http_post(dispatch_url, body := json, headers := secret)`.
   The URL + secret are read from a small config (Postgres GUC or a settings table).

4. **`POST /api/push/subscribe` and `/api/push/unsubscribe`** — browser sends the
   `PushSubscription` (endpoint + keys); route writes to Supabase server-side.
   Respects the no-browser→Supabase rule (browser → Vercel only).

5. **`POST /api/push/dispatch`** — verifies `PUSH_DISPATCH_SECRET`, loads the
   notification + recipient subscriptions, calls `web-push`. On `410 Gone` / `404`
   from the push service, **deletes** that dead subscription row (prune uninstalled
   devices). Best-effort: never throws back into the caller.

6. **`src/lib/push.ts`** — thin wrapper over `web-push` (VAPID config + send + prune).

7. **`web-push` dependency** — justified per the repo's dependency rule: it implements
   VAPID signing + RFC 8291 payload encryption (ECDH/HKDF/AES128GCM) — security-sensitive
   crypto that must not be hand-rolled. Mature, MIT, few transitive deps. (Contrast with
   the custom `sanitize.ts`, which was correctly hand-rolled because it's *not* crypto.)

8. **Client opt-in** — a `"use client"` "Enable notifications" button (in the bell area
   or profile settings). Triggered by a **user gesture** (browsers reject silent
   permission prompts; iOS is strict). On grant: subscribe via the SW, POST to
   `/api/push/subscribe`.

9. **`sw.js` gains** a `push` listener (`showNotification(title, { body, data:{url} })`)
   and a `notificationclick` listener (focus existing tab or open `data.url` — routes
   to the post/conversation, reusing the existing notification→route mapping).

**Existing code changed:** none of the 7 notification/action paths. Only *new* files +
2 *new* migrations + `layout.tsx`/bell opt-in UI additions.

### Tests (mocked, matches existing 247-test harness)
- `/api/push/subscribe`, `/api/push/unsubscribe`, `/api/push/dispatch` → integration
  tests using the thenable-self Supabase mock; `web-push` mocked.
- `src/lib/push.ts` → unit test: asserts 410 pruning + best-effort failure isolation.
- Service worker `push`/`notificationclick` → verified manually on device (documented,
  not silently skipped — jsdom can't exercise SW lifecycle).

---

## Layer 3 — App-icon badge count (small delta on Layer 2)

- Dispatch includes the unread count (already computed by `/api/notifications/count`)
  in the push payload. `sw.js` calls `navigator.setAppBadge(count)` on push;
  `navigator.clearAppBadge()` when the app opens / notifications are marked read.
- Optionally the open app calls `setAppBadge` when the existing 20s poll returns a
  new count.

**Honest platform truth (why "prove Layers 1–2 first" is right):**
- iOS icon badge is driven through the push while installed; the standalone JS
  `setAppBadge` path is historically flaky on iOS. Reliability is only knowable by
  testing on a real installed iPhone PWA — which Layers 1–2 enable.
- Android launcher badges are OEM/launcher-dependent, not guaranteed by spec. The
  notification itself is reliable; the *number on the icon* may not show.

Code cost is small; the uncertainty is entirely OS-side, not implementation-side.

---

## Sequencing & rollback

1. **Layer 1** — ship, review on real iPhone + Android. Reversible by deleting files.
2. **Layer 2** — ship behind the client opt-in (no user is pushed unless they tap
   "Enable notifications"). Reversible: drop the trigger + table; delete routes; the
   7 working paths were never touched.
3. **Layer 3** — decide after seeing Layers 1–2 on device.

## What explicitly does NOT change
- Polling (`/api/notifications/count` 20s, `/api/messages` 5s) — stays as-is; push
  complements it.
- Auth, session model, service-role pattern, no-browser→Supabase rule.
- The 7 notification-creation paths (6 triggers + `notifyMentions`).
- Existing notification rows, types, or routing.
```

---

## Layer 2 — IMPLEMENTED (activation runbook)

Code is merged. Push stays **completely inert** until the steps below are done —
no VAPID keys → `sendPushToUser` returns early; no `app_config` rows → the
Postgres trigger no-ops. So deploying the code changes nothing until you activate it.

### 1. Generate VAPID keys (once)

```bash
npx web-push generate-vapid-keys
```

### 2. Set Vercel env vars (Production + Preview)

| Var | Value |
|-----|-------|
| `VAPID_PUBLIC_KEY` | the generated public key |
| `VAPID_PRIVATE_KEY` | the generated private key |
| `VAPID_SUBJECT` | `mailto:kaenmai.admin@gmail.com` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | same as `VAPID_PUBLIC_KEY` (exposed to browser) |
| `PUSH_DISPATCH_SECRET` | `openssl rand -base64 32` |

Redeploy so the vars take effect.

### 3. Apply the two migrations

`20260828100000_push_subscriptions.sql` and `20260828110000_push_dispatch_trigger.sql`
(via `supabase db push` or the dashboard). The second enables `pg_net` and creates
the `app_config` table + the trigger.

### 4. Seed the dispatch config (so the trigger knows where to POST + the secret)

Run in the Supabase SQL editor (NOT a migration — keeps the secret out of git):

```sql
insert into public.app_config (key, value) values
  ('push_dispatch_url',    'https://kaenmai.vercel.app/api/push/dispatch'),
  ('push_dispatch_secret', '<the same value as PUSH_DISPATCH_SECRET>')
on conflict (key) do update set value = excluded.value;
```

### 5. Test end to end

1. On an **installed** PWA (iPhone 16.4+ must Add to Home Screen first), open
   Profile → Privacy & data → **Enable notifications**, grant permission.
2. From another account, message or mention that user.
3. The notification should appear on the lock/home screen; tapping it opens the
   post/conversation.

### Rollback

Fully reversible without touching working code:
- Remove the `app_config` rows → trigger no-ops (push silently off).
- Or `drop trigger notifications_dispatch_push on public.notifications;`.
- The seven existing notification-creation paths were never modified.

### Flow (as built)

```
event (message/follow/mention/…) → existing path inserts notifications row
   → AFTER INSERT trigger (pg_net, async) → POST /api/push/dispatch {notification_id}
   → route verifies PUSH_DISPATCH_SECRET, loads row + recipient subs
   → web-push → FCM / Apple push service → phone → sw.js shows notification
   → tap → notificationclick → focus/open the target URL
```

### Notes
- The 3 `npm audit` high-severity advisories are in `prisma`/`deepmerge-ts`
  (pre-existing, unrelated to `web-push`), on the Prisma CLI path only.
  Deliberately left as-is — see the analysis in `docs/product/roadmap.md`
  (Non-functional loose ends).
- Badge count (Layer 3) is already wired opportunistically: the dispatch payload
  carries the unread count and `sw.js` calls `setAppBadge`. iOS reliability to be
  confirmed on a real installed device before relying on it.

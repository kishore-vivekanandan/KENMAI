# PWA & Web Push Notifications

Kaenmai is an installable PWA and sends push notifications to the phone lock/home screen (someone messaged, mentioned, reacted, commented, followed, or connected). It complements the existing polling — polling keeps in-app badges live; push covers the app-closed case.

## Installability (Layer 1)
- `public/favicon/site.webmanifest` — `display: standalone`, `start_url: /feed`, navy `theme_color`, `any` + `maskable` icon variants (Android adaptive icons crop non-maskable icons).
- `public/sw.js` — a service worker that caches **nothing** (no `fetch` handler). It exists only to make the site installable (iOS requires a registered SW) and to host the push handlers. Because it caches nothing, it cannot serve stale pages.
- Registered via a feature-detected client component in the root layout; `appleWebApp` metadata enables standalone iOS launch.
- **iOS requires "Add to Home Screen"** before push works (iOS 16.4+). Android does not.

## Web Push Send Path (Layer 2)
Notifications are created by seven paths (six DB triggers + the `post_mention` server action). Rather than duplicate recipient logic into all seven, a single `AFTER INSERT ON notifications` trigger (`dispatch_push_notification`) — the one place all types converge — calls `POST /api/push/dispatch` via **`pg_net`** (async, so a push failure never slows or rolls back the triggering action). The route verifies the shared secret, loads the recipient's subscriptions, and sends with the **`web-push`** library (VAPID + RFC 8291 payload encryption). Dead endpoints (404/410 from the push service) are pruned.

```
event → existing path inserts notifications row
   → AFTER INSERT trigger (pg_net, async) → POST /api/push/dispatch {notification_id}
   → verify secret, load row + subscriptions → web-push → FCM / Apple → phone
   → sw.js push handler shows it; notificationclick focuses/opens the target URL
```

- **Opt-in** is per-device in Profile → Privacy & data (user gesture; feature-detected; supports enabling and turning off).
- **`web-push@3.6.7`** is pinned. Justified per the dependency rule: VAPID signing + payload encryption is security-sensitive crypto, not something to hand-roll.
- **Activation runbook:** see [`docs/features/pwa-push-plan.md`](./pwa-push-plan.md).

## App-icon Badge (Layer 3)
The badge always reflects the true unread total (bell + messages) from `/api/notifications/count`:
- The bell (present in the navbar app-wide) syncs the badge on mount and every poll.
- The SW clears the badge on notification tap; the app then re-syncs on load.
- Opening a post marks that post's bell notifications read (`mark_post_notifications_read`), and opening a conversation marks its messages read — so the badge drops to the correct remaining count.

## Notification Preferences (Delivery-Gated)

Users control what they're notified about via three curated categories (Profile → Privacy & data, defaults all on):
- **Direct interactions** — mentions, messages, reactions, comments, connections.
- **Kalam opportunities** — `kalam_match`.
- **Network effect** — `affiliation_joined` (someone you share an affiliation with joins).

Backed by `notify_interactions` / `notify_kalam` / `notify_network` booleans on profiles. **Enforced at delivery, not creation:** the 6 notification triggers are untouched; the bell list/count and push dispatch filter by prefs (`src/lib/notification-prefs.ts` `CATEGORY_OF` map). Muted rows still exist, so re-enabling a category restores its history.

The **network-effect** notification is the retention half of cold-start: it fires from `addAffiliation` — when a user first affiliates with an org, existing active co-affiliates are notified (capped, first-affiliation-only to avoid re-spam).

## Product Metrics (Privacy-by-Design Analytics)

The `/admin` dashboard shows product metrics — but there is **no analytics tool, no events table, no cookies, and no per-user tracking**. `getProductMetrics()` (`src/features/admin/metrics.ts`) computes **aggregate row counts from data already stored** (users, % with an affiliation / who posted / in a Vattam, posts & Kalam posts this week, connections, follows, top Vattams). Because it introduces no new data collection and exposes only counts (never individuals), it carries no additional compliance surface and needs no consent banner.

**Deliberate limitation:** retention ("did this user return?") and per-user funnels require following an individual over time, which the no-user-tracking posture rules out. These metrics measure *adoption and volume/trend*, not per-user behaviour — a conscious trade-off favouring the low-compliance stance.

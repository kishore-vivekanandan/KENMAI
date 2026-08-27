// Kaenmai service worker.
//
// Deliberately minimal on the caching front: it does NOT intercept fetches and
// does NOT cache any pages or assets. Every navigation and request hits the
// network exactly as it would without a service worker. This eliminates the
// classic "PWA served me a stale page" failure mode — there is no cache to go
// stale.
//
// It does two things:
//   1. Makes the site installable (iOS Safari only treats a site as an
//      installable app, and only allows Web Push, when a service worker is
//      registered).
//   2. Handles Web Push: shows notifications and routes clicks (see the `push`
//      and `notificationclick` handlers below).
//
// If you ever add caching here, use a versioned cache with an explicit update
// strategy — an unversioned cache is how a service worker breaks a live site.

// Activate immediately on first install and take control without requiring a
// second page load. Safe here because we never serve cached content.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Intentionally no `fetch` handler: requests go straight to the network.

// ── Web Push (Layer 2) ──────────────────────────────────────────────────────
// Show a notification when the push service delivers one, even if no tab is
// open. Payload is JSON: { title, body, url, badge? }.
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }

  const title = payload.title || "Kaenmai";
  const options = {
    body: payload.body || "",
    icon: "/favicon/android-chrome-192x192.png",
    badge: "/favicon/favicon-32x32.png",
    // Stash the target URL so notificationclick can route to it.
    data: { url: payload.url || "/feed" },
  };

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, options);
      // App-icon badge count (Layer 3). Best-effort — unsupported on some
      // platforms; guarded so it never throws.
      if (typeof payload.badge === "number" && self.navigator.setAppBadge) {
        try {
          if (payload.badge > 0) {
            await self.navigator.setAppBadge(payload.badge);
          } else {
            await self.navigator.clearAppBadge();
          }
        } catch {
          /* badge unsupported — ignore */
        }
      }
    })(),
  );
});

// Focus an existing tab (navigating it to the target) or open a new one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/feed";

  event.waitUntil(
    (async () => {
      // Clear the app-icon badge on tap. The opened app re-syncs the badge to
      // the true unread count when it loads/polls, so this self-corrects if
      // other unread items remain.
      if (self.navigator.clearAppBadge) {
        try {
          await self.navigator.clearAppBadge();
        } catch {
          /* badge unsupported — ignore */
        }
      }

      const allClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of allClients) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) {
            try {
              await client.navigate(url);
            } catch {
              /* cross-origin or not allowed — ignore */
            }
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(url);
      }
    })(),
  );
});

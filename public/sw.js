// Kaenmai service worker — Layer 1 (installability only).
//
// Deliberately minimal: it does NOT intercept fetches and does NOT cache any
// pages or assets. Every navigation and request hits the network exactly as it
// would without a service worker. This eliminates the classic "PWA served me a
// stale page" failure mode — there is no cache to go stale.
//
// Why it exists at all:
//   1. iOS Safari only treats a site as an installable app (and only allows Web
//      Push later) when a service worker is registered.
//   2. It is the future home of the `push` and `notificationclick` handlers
//      added in Layer 2. None of that is present yet.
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

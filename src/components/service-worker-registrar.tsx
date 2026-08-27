"use client";

import { useEffect } from "react";

/**
 * Registers the service worker (public/sw.js) once, client-side.
 *
 * Feature-detected: a no-op in browsers without service worker support and
 * during SSR. Registration failures are swallowed — a failed registration must
 * never affect the running app. The worker itself does no caching (see sw.js),
 * so this cannot cause stale pages.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Non-fatal: the app works without the service worker; installability
      // and (later) push simply won't be available on this session.
    });
  }, []);

  return null;
}

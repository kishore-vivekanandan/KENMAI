"use client";

import { useEffect } from "react";

const KEY = "kaenmai_avatar";

/**
 * Persists the current user's avatar URL to localStorage whenever the real
 * navbar/bottom-nav renders. The loading skeleton reads it back (see
 * CachedAvatar) so the avatar stays visible across navigations instead of
 * flashing to a blank placeholder. Renders nothing.
 *
 * Keeps the cache fresh: if the user changes their avatar, the next real render
 * writes the new URL, so the skeleton shows the updated one from then on.
 */
export function AvatarCacheWriter({ url }: { url: string | null }) {
  useEffect(() => {
    try {
      if (url) localStorage.setItem(KEY, url);
      else localStorage.removeItem(KEY);
    } catch {
      /* localStorage unavailable (private mode) — non-fatal */
    }
  }, [url]);

  return null;
}

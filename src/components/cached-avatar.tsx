"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const KEY = "kaenmai_avatar";

/**
 * Renders the current user's avatar in the loading skeleton, read from the
 * localStorage cache written by AvatarCacheWriter on real page loads. Falls
 * back to a shimmering placeholder circle when nothing is cached yet (first-ever
 * load) or localStorage is unavailable.
 *
 * Reads on mount (not during SSR) to avoid a hydration mismatch — the server
 * can't know localStorage, so the initial render is the placeholder and the
 * cached image swaps in immediately on the client.
 */
export function CachedAvatar({ size = 24 }: { size?: number }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUrl(localStorage.getItem(KEY));
    } catch {
      /* ignore */
    }
  }, []);

  if (url) {
    return (
      <Image
        src={url}
        alt=""
        width={size}
        height={size}
        style={{ borderRadius: "999px", objectFit: "cover", flexShrink: 0 }}
      />
    );
  }
  return <span className="k-skeleton" style={{ width: size, height: size, borderRadius: "999px", display: "inline-block" }} />;
}

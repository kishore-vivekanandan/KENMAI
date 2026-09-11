"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FeedSwitcher, type FeedView } from "./feed-switcher";

// Ceiling for how long the dimmed "switching" state may linger. The server
// render carrying the new view normally clears it within a few hundred ms;
// the timer only matters when navigation resolves without the view prop ever
// changing (e.g. a fast A→B→A click whose final URL equals the starting
// URL) — fail-soft rather than leaving the feed dimmed forever.
const PENDING_TIMEOUT_MS = 8000;

const DIMMED_OPACITY = 0.45;

/**
 * The Kaenmai / My Posts switcher plus the posts region below it.
 *
 * A view switch is a search-params-only navigation (`/feed?view=me`) on the
 * same route segment — Next.js does NOT show the route's `loading.tsx` for
 * that, so the server re-queries silently and the old posts sit there with no
 * feedback. This wrapper bridges the gap: on switch it dims and `inert`s the
 * posts region — keeping the old posts visible as context (product decision:
 * dimmed/disabled over placeholder skeleton cards) — until the server render
 * with the new `view` arrives. The `PostComposer` sits outside this component
 * on the page, so it is never dimmed or disabled.
 */
export function FeedPostsArea({
  view,
  children,
}: {
  view: FeedView;
  children: ReactNode;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pendingView, setPendingView] = useState<FeedView | null>(null);
  // The server-provided view at the moment of the click. A different value in
  // a later render means the new data has landed.
  const [viewAtSwitch, setViewAtSwitch] = useState<FeedView>(view);
  const isPending = pendingView !== null;

  // New data arrived — the server render changed the view prop since the
  // click. Release the dimmed state.
  useEffect(() => {
    if (pendingView !== null && view !== viewAtSwitch) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPendingView(null);
    }
  }, [view, pendingView, viewAtSwitch]);

  // Fail-soft ceiling (see PENDING_TIMEOUT_MS).
  useEffect(() => {
    if (!isPending) return;
    const t = setTimeout(() => setPendingView(null), PENDING_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [isPending, pendingView]);

  const switchTo = (next: FeedView) => {
    // Compare against the view the user is effectively on — a pending switch
    // already counts, so a fast A→B→A double-click issues both navigations
    // (last one wins) instead of swallowing the second click, while clicking
    // the already-active tab does nothing at all.
    const effectiveView = pendingView ?? view;
    if (next === effectiveView) return;
    setViewAtSwitch(view);
    setPendingView(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next === "everyone") {
      params.delete("view");
    } else {
      params.set("view", next);
    }
    router.push(`/feed?${params.toString()}`);
  };

  return (
    <>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "0.5rem" }}>
        <FeedSwitcher onSwitch={switchTo} />
      </div>
      <div
        inert={isPending}
        aria-busy={isPending}
        style={{
          opacity: isPending ? DIMMED_OPACITY : 1,
          transition: "opacity 0.15s ease",
        }}
      >
        {children}
      </div>
    </>
  );
}

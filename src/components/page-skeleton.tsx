// Shared loading skeleton shown during route navigation (Next.js loading.tsx).
//
// MUST be pure static markup — no data fetching, no async. It renders instantly
// while the destination server component fetches, giving standalone-PWA users
// (who have no browser loading bar) immediate "something's happening" feedback.
// Reuses the real k- chrome classes so the navbar/bottom-nav frame matches the
// page that's about to appear; only the content area is placeholder.

function SkeletonLine({ width, height = 10 }: { width: string; height?: number }) {
  return <div className="k-skeleton" style={{ width, height, borderRadius: 5 }} />;
}

function SkeletonCard() {
  return (
    <div className="k-card" style={{ display: "flex", gap: "0.75rem", marginBottom: "0.75rem" }}>
      <div className="k-skeleton" style={{ width: 40, height: 40, borderRadius: "999px", flexShrink: 0 }} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.5rem", paddingTop: "0.15rem" }}>
        <SkeletonLine width="45%" />
        <SkeletonLine width="90%" />
        <SkeletonLine width="70%" />
      </div>
    </div>
  );
}

/**
 * Generic full-page loading skeleton: a static navbar/bottom-nav frame plus a
 * few placeholder cards. Used by every route's loading.tsx.
 */
export function PageSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <>
      {/* Static navbar shell — no data, no fetch. */}
      <nav className="k-navbar" aria-hidden>
        <div className="k-navbar-inner">
          <span className="k-logo">
            <span className="k-logo-text">Kaenmai</span>
          </span>
        </div>
      </nav>

      <div className="k-page" aria-busy="true" aria-label="Loading">
        <div className="k-skeleton" style={{ width: "40%", height: 20, borderRadius: 6, marginBottom: "1.25rem" }} />
        {Array.from({ length: cards }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>

      {/* Static bottom-nav shell (mobile). */}
      <nav className="k-bottom-nav" aria-hidden>
        {["Feed", "Discover", "Connect", "Profile"].map((label) => (
          <span key={label} className="k-bottom-nav-item">
            <span style={{ width: 22, height: 22, borderRadius: 6, border: "1.5px solid currentColor", opacity: 0.5, display: "inline-block" }} />
            <span>{label}</span>
          </span>
        ))}
      </nav>
    </>
  );
}

import Image from "next/image";
import { CachedAvatar } from "@/components/cached-avatar";

// Shared loading skeleton shown during route navigation (Next.js loading.tsx).
//
// MUST be pure static markup — no data fetching, no async. It renders instantly
// while the destination server component fetches, giving standalone-PWA users
// (who have no browser loading bar) immediate "something's happening" feedback.
//
// The navbar and bottom-nav chrome are reproduced faithfully from the real
// components (same k- classes, same SVG icons, real logo) so ONLY the content
// area looks like it's loading — the frame stays identical to the loaded page.
// The few data-driven bits (avatar, unread counts) are the only placeholders.

function IconSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
    </svg>
  );
}
function IconBell() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}
function IconMessage() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}
function IconFeed() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 11a9 9 0 0 1 9 9" /><path d="M4 4a16 16 0 0 1 16 16" /><circle cx="5" cy="19" r="1" />
    </svg>
  );
}
function IconCompass() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
    </svg>
  );
}
function IconUsers() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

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
 * Generic full-page loading skeleton: the real navbar/bottom-nav chrome with
 * placeholder content. Used by every route's loading.tsx.
 */
export function PageSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <>
      {/* Navbar — mirrors the real one; static icons, avatar placeholder. */}
      <nav className="k-navbar" aria-hidden>
        <div className="k-navbar-inner">
          <span className="k-logo">
            <Image src="/logo-white.png" alt="Kaenmai" width={60} height={60} priority style={{ flexShrink: 0 }} />
            <span>
              <span className="k-logo-text">Kaenmai</span>
              <span className="k-logo-ta" lang="ta">கேண்மை</span>
            </span>
          </span>

          <div className="k-nav-right" style={{ marginLeft: "auto" }}>
            <span className="k-search-wrap">
              <span className="k-search-icon-btn"><IconSearch /></span>
            </span>
            <span className="k-nav-icon-btn"><IconBell /></span>
            <span className="k-nav-icon-btn"><IconMessage /></span>
          </div>
        </div>
      </nav>

      <div className="k-page" aria-busy="true" aria-label="Loading">
        <div className="k-skeleton" style={{ width: "40%", height: 20, borderRadius: 6, marginBottom: "1.25rem" }} />
        {Array.from({ length: cards }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>

      {/* Bottom nav — mirrors the real one; real icons, avatar placeholder. */}
      <nav className="k-bottom-nav" aria-hidden>
        <span className="k-bottom-nav-item"><IconFeed /><span>Feed</span></span>
        <span className="k-bottom-nav-item"><IconCompass /><span>Discover</span></span>
        <span className="k-bottom-nav-item"><IconUsers /><span>Connect</span></span>
        <span className="k-bottom-nav-item">
          <CachedAvatar size={24} />
          <span>Profile</span>
        </span>
      </nav>
    </>
  );
}

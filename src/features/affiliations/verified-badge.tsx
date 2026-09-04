import type { CSSProperties } from "react";

/**
 * Kaenmai "verified" mark: shown next to a member's name when they have at least
 * one community-confirmed (T1) affiliation. Deliberately its OWN shape — a teal
 * shield with an inset check — not a clone of X's or Instagram's scalloped
 * checkmark (those are trademarked). Meaning: "a shared past here has been
 * confirmed by people who were there."
 *
 * Pure presentation, in a module free of server-action / `@/auth` imports so it
 * stays render-testable in jsdom (mirrors trust-badge.tsx; see the ARCHITECTURE
 * learning "a pure presentational component must not transitively import @/auth").
 *
 * Returns null when not verified, so callers render it unconditionally:
 *   {name}<VerifiedBadge verified={person.is_verified} />
 */
export function VerifiedBadge({ verified, size = 14 }: { verified: boolean; size?: number }) {
  if (!verified) return null;

  const style: CSSProperties = {
    display: "inline-block",
    verticalAlign: "-0.15em",
    marginLeft: "0.28em",
    flexShrink: 0,
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-label="Verified"
      style={style}
    >
      <title>Verified — a confirmed affiliation</title>
      {/* Shield outline (distinct from a round/scalloped checkmark badge). */}
      <path
        d="M12 2 4 5v6c0 4.5 3.2 8.4 8 9.9 4.8-1.5 8-5.4 8-9.9V5l-8-3Z"
        fill="var(--teal, #0D9488)"
      />
      {/* Inset check. */}
      <path
        d="m8.5 11.8 2.4 2.4 4.6-4.9"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

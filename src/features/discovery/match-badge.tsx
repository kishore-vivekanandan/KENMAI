import type { CSSProperties } from "react";

/**
 * Kaenmai "High Match" badge: shown for discovered users who have a high
 * value_score (based on skill/interest overlap).
 * 
 * Styled as a small, subtle gold/amber spark to denote "value" without
 * competing with the teal "verified" shield.
 */
export function MatchBadge({ score, threshold = 10, size = 14 }: { score: number; threshold?: number; size?: number }) {
  if (score < threshold) return null;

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
      aria-label="High Match"
      style={style}
    >
      <title>High Match — skills align with your interests</title>
      {/* A simple spark/star shape to denote a 'match' or 'value' */}
      <path
        d="M12 2l1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2Z"
        fill="var(--amber, #D97706)"
      />
    </svg>
  );
}

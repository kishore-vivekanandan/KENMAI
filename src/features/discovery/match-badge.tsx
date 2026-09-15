import type { CSSProperties } from "react";

/**
 * Kaenmai "value" badge: a small, subtle gold/amber spark denoting that a
 * discovered person or post carries a value signal — without competing with the
 * teal "verified" shield.
 *
 * The caller decides both *whether* the badge applies (`show`) and *what it
 * means* (`label`), because the signal differs by surface: on discovery cards it
 * is skill/interest overlap; in the Kalam feed it is reciprocal intent. The
 * badge itself makes no claim about the reason.
 */
export function MatchBadge({ show, label, size = 14 }: { show: boolean; label: string; size?: number }) {
  if (!show) return null;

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
      aria-label={label}
      style={style}
    >
      <title>{label}</title>
      {/* A simple spark/star shape to denote a 'match' or 'value'. */}
      <path
        d="M12 2l1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2Z"
        fill="var(--amber, #D97706)"
      />
    </svg>
  );
}

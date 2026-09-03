import type { PresenceState } from "@/lib/presence";

const LABEL: Record<Exclude<PresenceState, "offline">, string> = {
  online: "Online",
  away: "Away",
};

/**
 * A small coloured dot overlaid on an avatar's bottom-right corner. Render it
 * as a sibling of the avatar inside a `.k-avatar-wrap` span.
 *
 * Renders nothing for "offline" or null (privacy-suppressed) — only "online"
 * (green) and "away" (amber) show a dot, keeping person lists uncluttered.
 */
export function PresenceDot({ state }: { state: PresenceState | null }) {
  if (state === null || state === "offline") return null;
  return (
    <span
      className={`k-presence-dot k-presence-${state}`}
      aria-label={LABEL[state]}
      title={LABEL[state]}
    />
  );
}

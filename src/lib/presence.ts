// Online presence, resolved at read time from a single last_active_at timestamp.
// No activity history is stored (privacy by design) — the three states are
// derived here from how long ago the target last sent a heartbeat (the 20s
// notification-count poll; see src/app/api/notifications/count/route.ts).

export type PresenceState = "online" | "away" | "offline";

/** Active within this window => online. */
export const PRESENCE_ONLINE_MS = 2 * 60 * 1000; // 2 minutes
/** Active within this window (but not online) => away; beyond it => offline. */
export const PRESENCE_AWAY_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Resolve the presence dot to show a viewer for a target person.
 *
 * Reciprocal privacy: if EITHER party has presence disabled, returns null —
 * a disabled user is invisible to others AND blind to everyone else's status.
 *
 * @returns "online" | "away" | "offline", or null to render no dot at all.
 *   Callers currently render only "online"/"away"; "offline" and null both mean
 *   "no dot", but the distinction is kept so the rule stays explicit.
 */
export function resolvePresence(
  viewerPresenceEnabled: boolean,
  targetPresenceEnabled: boolean,
  targetLastActiveAt: string | null,
  now: number = Date.now(),
): PresenceState | null {
  if (!viewerPresenceEnabled || !targetPresenceEnabled) return null;
  if (!targetLastActiveAt) return "offline";

  const elapsed = now - new Date(targetLastActiveAt).getTime();
  if (elapsed < PRESENCE_ONLINE_MS) return "online";
  if (elapsed < PRESENCE_AWAY_MS) return "away";
  return "offline";
}

import type { VerificationTier } from "@/lib/types/affiliations";

/**
 * The affiliation trust badge — positive copy, never a warning (plan section
 * 4.4 / 3.5). T0 is a neutral "Self-reported", not a red "unverified"; T1 is a
 * warm "Confirmed by N people you were with".
 *
 * Pure presentation, deliberately in its own module (no server-action import)
 * so components that only show the badge don't pull the vouch action's
 * `@/auth` chain into jsdom render tests.
 */
export function TrustBadge({ tier, vouchCount }: { tier: VerificationTier; vouchCount: number }) {
  if (tier === "T1") {
    return (
      <p style={{ fontSize: "0.72rem", color: "var(--teal)", margin: "0.15rem 0 0", fontWeight: 600 }}>
        ✓ Confirmed{vouchCount > 0 ? ` by ${vouchCount} ${vouchCount === 1 ? "person" : "people"} you were with` : ""}
      </p>
    );
  }
  return (
    <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: "0.15rem 0 0" }}>Self-reported</p>
  );
}

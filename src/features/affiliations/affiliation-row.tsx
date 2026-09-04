"use client";

import { useState, useTransition } from "react";
import { vouchForAffiliation } from "@/features/affiliations/vouch-actions";
import { TrustBadge } from "@/features/affiliations/trust-badge";
import type { VerificationTier } from "@/lib/types/affiliations";

const KIND_ICON: Record<string, string> = {
  company: "🏢",
  university: "🎓",
  school: "🏫",
  community: "🌐",
  sport: "🏅",
};

/**
 * One affiliation row on a person's profile: org / role / dates, a trust badge
 * (self-reported vs confirmed — plan section 4.4), and, when the viewer shares
 * this org and hasn't vouched yet, a quiet "Confirm" affordance (4.3B).
 *
 * The badge is positive framing: T0 is a neutral "Self-reported", never a red
 * "unverified" warning; T1 is a warm "Confirmed by N people you were with".
 */
export function AffiliationRow({
  affiliationId,
  orgName,
  orgKind,
  role,
  startedOn,
  endedOn,
  tier,
  vouchCount,
  canVouch,
  alreadyVouched,
}: {
  affiliationId: string;
  orgName: string;
  orgKind: string | null;
  role: string | null;
  startedOn: string | null;
  endedOn: string | null;
  tier: VerificationTier;
  vouchCount: number;
  canVouch: boolean; // viewer shares this org (eligible to confirm)
  alreadyVouched: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [vouched, setVouched] = useState(alreadyVouched);
  const [error, setError] = useState<string | null>(null);

  const icon = orgKind ? KIND_ICON[orgKind] ?? "•" : "•";
  const start = startedOn ? startedOn.slice(0, 7).replace("-", "/") : null;
  const end = endedOn ? endedOn.slice(0, 7).replace("-", "/") : startedOn ? "Present" : null;

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await vouchForAffiliation(affiliationId);
      if (result.error) setError(result.error);
      else setVouched(true);
    });
  }

  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "0.6rem" }}>
      <span style={{ fontSize: "1rem", flexShrink: 0, marginTop: "0.05rem" }}>{icon}</span>
      <div style={{ flex: 1 }}>
        <span style={{ fontWeight: 600, fontSize: "0.875rem", color: "var(--text-primary)" }}>{orgName}</span>
        {role && <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginLeft: "0.4rem" }}>· {role}</span>}
        {(start || end) && (
          <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: "0.1rem 0 0" }}>
            {[start, end].filter(Boolean).join(" – ")}
          </p>
        )}
        <TrustBadge tier={tier} vouchCount={vouchCount} />
      </div>
      {canVouch && !vouched && (
        <button
          onClick={confirm}
          disabled={isPending}
          className="k-btn-ghost"
          style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", whiteSpace: "nowrap", color: "var(--teal)" }}
        >
          You were there too? Confirm
        </button>
      )}
      {canVouch && vouched && (
        <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", whiteSpace: "nowrap" }}>✓ Confirmed</span>
      )}
      {error && <span role="alert" style={{ fontSize: "0.72rem", color: "#dc2626" }}>{error}</span>}
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { respondToRequest } from "./actions";
import { vouchForAffiliation } from "@/features/affiliations/vouch-actions";
import type { VouchableAffiliation } from "@/lib/types/affiliations";

export function RequestActions({
  requestId,
  vouchable = [],
}: {
  requestId: string;
  vouchable?: VouchableAffiliation[];
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Affiliations the viewer could confirm on accept — only those not already
  // vouched. Pre-unchecked (opt-in): a forger who cons someone into accepting
  // doesn't auto-earn a vouch (plan section 4.3A).
  const confirmable = vouchable.filter((v) => !v.already_vouched);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  function respond(status: "accepted" | "declined") {
    setError(null);
    startTransition(async () => {
      const result = await respondToRequest(requestId, status);
      if (result.error) {
        setError(result.error);
        return;
      }
      // On accept, fire any ticked vouches. Best-effort: a vouch failure must
      // not undo the accept the user already got — the connection is the point.
      if (status === "accepted") {
        for (const v of confirmable) {
          if (checked[v.affiliation_id]) await vouchForAffiliation(v.affiliation_id);
        }
      }
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
      {confirmable.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
          {confirmable.map((v) => (
            <label
              key={v.affiliation_id}
              style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontSize: "0.8rem", color: "var(--text-secondary)", cursor: "pointer" }}
            >
              <input
                type="checkbox"
                checked={checked[v.affiliation_id] ?? false}
                onChange={(e) => setChecked((c) => ({ ...c, [v.affiliation_id]: e.target.checked }))}
                disabled={isPending}
              />
              I can confirm we were both at {v.organization_name}
            </label>
          ))}
        </div>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <button
          disabled={isPending}
          onClick={() => respond("accepted")}
          className="k-btn-primary"
          style={{ height: "36px", fontSize: "0.82rem" }}
        >
          Accept
        </button>
        <button
          disabled={isPending}
          onClick={() => respond("declined")}
          className="k-btn-outline"
          style={{ height: "36px", fontSize: "0.82rem" }}
        >
          Decline
        </button>
        {error && (
          <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626" }}>{error}</span>
        )}
      </div>
    </div>
  );
}

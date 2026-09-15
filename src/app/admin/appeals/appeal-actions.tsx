"use client";

import { useState, useTransition } from "react";
import { resolveAppeal } from "./actions";

/**
 * Approve/Reject buttons for a pending appeal. Calls the resolveAppeal server
 * action and surfaces its error inline — a restore failure (e.g. the post no
 * longer exists) must be visible to the admin, not silently discarded as it was
 * when these were fire-and-forget server-action forms.
 */
export function AppealActions({ appealId }: { appealId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function act(status: "approved" | "rejected") {
    setError(null);
    startTransition(async () => {
      const res = await resolveAppeal(appealId, status);
      if ("error" in res) setError(res.error);
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
      <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() => act("approved")}
          disabled={isPending}
          className="k-btn-ghost"
          style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "var(--teal)" }}
        >
          Approve
        </button>
        <button
          type="button"
          onClick={() => act("rejected")}
          disabled={isPending}
          className="k-btn-ghost"
          style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "var(--text-muted)" }}
        >
          Reject
        </button>
      </div>
      {error && (
        <span style={{ fontSize: "0.68rem", color: "#ef4444", maxWidth: 200 }}>{error}</span>
      )}
    </div>
  );
}

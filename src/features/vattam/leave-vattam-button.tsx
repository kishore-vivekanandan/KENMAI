"use client";

import { useState, useTransition } from "react";
import { leaveVattam } from "./actions";

export function LeaveVattamButton({
  vattamId,
  vattamSlug,
}: {
  vattamId: string;
  vattamSlug: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
      <button
        className="k-btn-outline"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const result = await leaveVattam(vattamId, vattamSlug);
            if (result.error) setError(result.error);
          })
        }
      >
        {isPending ? "Leaving…" : "Leave Vattam"}
      </button>
      {error && (
        <span role="alert" style={{ fontSize: "0.82rem", color: "#dc2626" }}>
          {error}
        </span>
      )}
    </div>
  );
}

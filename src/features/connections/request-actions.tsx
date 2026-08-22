"use client";

import { useState, useTransition } from "react";
import { respondToRequest } from "./actions";

export function RequestActions({ requestId }: { requestId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function respond(status: "accepted" | "declined") {
    setError(null);
    startTransition(async () => {
      const result = await respondToRequest(requestId, status);
      if (result.error) setError(result.error);
    });
  }

  return (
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
  );
}

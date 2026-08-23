"use client";

import { useState, useTransition } from "react";
import { unfollowUser } from "./actions";

export function UnfollowButton({ targetId }: { targetId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await unfollowUser(targetId);
            if (result.error) setError(result.error);
          });
        }}
        style={{
          padding: "0.3rem 0.8rem", borderRadius: "999px",
          border: "1.5px solid rgba(0,0,0,0.10)", background: "transparent",
          fontSize: "0.78rem", fontWeight: 500, color: "var(--text-muted)",
          cursor: "pointer", transition: "all 0.15s", fontFamily: "inherit",
          opacity: isPending ? 0.5 : 1,
        }}
        onMouseOver={(e) => {
          (e.currentTarget as HTMLButtonElement).style.borderColor = "#e11d48";
          (e.currentTarget as HTMLButtonElement).style.color = "#e11d48";
          (e.currentTarget as HTMLButtonElement).style.background = "rgba(225,29,72,0.06)";
        }}
        onMouseOut={(e) => {
          (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(0,0,0,0.10)";
          (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)";
          (e.currentTarget as HTMLButtonElement).style.background = "transparent";
        }}
      >
        {isPending ? "…" : "Unfollow"}
      </button>
      {error && (
        <span role="alert" style={{ fontSize: "0.75rem", color: "#dc2626" }}>{error}</span>
      )}
    </span>
  );
}

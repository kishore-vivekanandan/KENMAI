"use client";

import { useState, useTransition } from "react";
import { blockUser, unblockUser } from "./actions";

export function BlockButton({
  targetId,
  initialBlocked,
}: {
  targetId: string;
  initialBlocked: boolean;
}) {
  const [blocked, setBlocked] = useState(initialBlocked);
  const [isPending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleBlock() {
    setError(null);
    startTransition(async () => {
      const result = await blockUser(targetId);
      if (result.error) { setError(result.error); return; }
      setBlocked(true);
      setConfirm(false);
    });
  }

  function handleUnblock() {
    setError(null);
    startTransition(async () => {
      const result = await unblockUser(targetId);
      if (result.error) { setError(result.error); return; }
      setBlocked(false);
    });
  }

  if (blocked) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <button
          type="button"
          onClick={handleUnblock}
          disabled={isPending}
          className="k-btn-ghost"
          style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}
        >
          {isPending ? "…" : "Unblock"}
        </button>
        {error && <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626" }}>{error}</span>}
      </div>
    );
  }

  if (confirm) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
        <span style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>Block this user?</span>
        <button type="button" onClick={handleBlock} disabled={isPending}
          style={{ height: "32px", padding: "0 0.85rem", borderRadius: "999px", background: "#dc2626", color: "#fff", fontWeight: 600, fontSize: "0.82rem", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
          {isPending ? "…" : "Yes, block"}
        </button>
        <button type="button" onClick={() => setConfirm(false)} disabled={isPending} className="k-btn-ghost" style={{ fontSize: "0.82rem" }}>
          Cancel
        </button>
        {error && <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626" }}>{error}</span>}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirm(true)}
      className="k-btn-ghost"
      style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}
    >
      Block
    </button>
  );
}

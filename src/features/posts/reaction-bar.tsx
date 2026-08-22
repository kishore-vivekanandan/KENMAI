"use client";

import { useState, useTransition } from "react";
import { react } from "./actions";
import { REACTION_KINDS, type ReactionKind } from "@/lib/types/posts";

export function ReactionBar({
  postId,
  reactionCount,
  myReaction,
}: {
  postId: string;
  reactionCount: number;
  myReaction: ReactionKind | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle(kind: ReactionKind) {
    setError(null);
    startTransition(async () => {
      const result = await react(postId, kind);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.4rem" }}>
      {REACTION_KINDS.map((r) => {
        const active = myReaction === r.kind;
        return (
          <button
            key={r.kind}
            type="button"
            disabled={isPending}
            onClick={() => toggle(r.kind)}
            aria-pressed={active}
            title={r.label}
            className={`k-reaction${active ? " active" : ""}`}
          >
            <span aria-hidden>{r.emoji}</span>
            <span>{r.label}</span>
          </button>
        );
      })}
      {reactionCount > 0 && (
        <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginLeft: "0.15rem" }}>
          {reactionCount}
        </span>
      )}
      {error && (
        <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626" }}>{error}</span>
      )}
    </div>
  );
}

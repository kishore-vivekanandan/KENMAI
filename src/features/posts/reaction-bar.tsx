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
    <div className="flex flex-wrap items-center gap-2">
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
            className={`flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-50 ${
              active
                ? "border-transparent bg-foreground text-background"
                : "border-black/[.12] hover:bg-black/[.04] dark:border-white/[.16] dark:hover:bg-white/[.08]"
            }`}
          >
            <span aria-hidden>{r.emoji}</span>
            <span>{r.label}</span>
          </button>
        );
      })}
      {reactionCount > 0 && (
        <span className="text-sm text-zinc-500">{reactionCount}</span>
      )}
      {error && (
        <span role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { deletePost } from "./actions";

export function DeletePostButton({ postId }: { postId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await deletePost(postId);
            if (result.error) setError(result.error);
          });
        }}
        className="k-btn-ghost"
        style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}
      >
        {isPending ? "…" : "Delete"}
      </button>
      {error && (
        <span role="alert" style={{ fontSize: "0.72rem", color: "#dc2626" }}>{error}</span>
      )}
    </>
  );
}

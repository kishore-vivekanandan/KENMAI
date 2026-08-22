"use client";

import { useState, useTransition } from "react";
import { addComment } from "./actions";

export function CommentComposer({ postId }: { postId: string }) {
  const [body, setBody] = useState("");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!body.trim()) return;
    setError(null);
    startTransition(async () => {
      const result = await addComment(postId, body);
      if (result.error) setError(result.error);
      else setBody("");
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={2}
        maxLength={2000}
        placeholder="Add a comment…"
        className="k-input"
        style={{ resize: "none" }}
      />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "0.6rem" }}>
        {error && (
          <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626" }}>{error}</span>
        )}
        <button
          type="button"
          onClick={submit}
          disabled={isPending || !body.trim()}
          className="k-btn-primary"
          style={{ height: "36px", fontSize: "0.82rem" }}
        >
          {isPending ? "Posting…" : "Comment"}
        </button>
      </div>
    </div>
  );
}

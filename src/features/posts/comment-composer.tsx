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
    <div className="flex flex-col gap-2">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={2}
        maxLength={2000}
        placeholder="Add a comment…"
        className="w-full resize-none rounded-lg border border-black/[.12] bg-white px-3 py-2 text-sm outline-none focus:border-black/40 dark:border-white/[.16] dark:bg-transparent dark:focus:border-white/40"
      />
      <div className="flex items-center gap-3 self-end">
        {error && (
          <span role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </span>
        )}
        <button
          type="button"
          onClick={submit}
          disabled={isPending || !body.trim()}
          className="flex h-9 items-center rounded-full bg-foreground px-4 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {isPending ? "Posting…" : "Comment"}
        </button>
      </div>
    </div>
  );
}

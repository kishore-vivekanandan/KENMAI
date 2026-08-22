"use client";

import { useTransition } from "react";
import { deleteComment } from "./actions";

export function DeleteCommentButton({
  commentId,
  postId,
}: {
  commentId: string;
  postId: string;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          await deleteComment(commentId, postId);
        })
      }
      className="text-xs text-zinc-400 hover:text-red-600 disabled:opacity-50 dark:hover:text-red-400"
    >
      {isPending ? "…" : "Delete"}
    </button>
  );
}

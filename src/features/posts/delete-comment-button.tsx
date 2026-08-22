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
      className="k-btn-ghost"
      style={{ fontSize: "0.72rem", padding: "0.15rem 0.45rem" }}
    >
      {isPending ? "…" : "Delete"}
    </button>
  );
}

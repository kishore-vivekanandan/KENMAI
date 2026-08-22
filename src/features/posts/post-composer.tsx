"use client";

import { useActionState, useEffect, useState } from "react";
import { createPost, type ActionResult } from "./actions";

const initialState: ActionResult | undefined = undefined;

export function PostComposer() {
  const [state, formAction, isPending] = useActionState(
    createPost,
    initialState,
  );
  // Remount the textarea after a successful post to clear it.
  const [clearKey, setClearKey] = useState(0);
  useEffect(() => {
    if (state?.error === null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setClearKey((k) => k + 1);
    }
  }, [state]);

  return (
    <form
      action={formAction}
      className="flex flex-col gap-3 rounded-xl border border-black/[.08] p-4 dark:border-white/[.12]"
    >
      <textarea
        key={clearKey}
        name="body"
        rows={3}
        maxLength={3000}
        placeholder="Share something with your Kaenmai…"
        className="w-full resize-none rounded-lg border border-black/[.12] bg-white px-3 py-2 text-sm outline-none focus:border-black/40 dark:border-white/[.16] dark:bg-transparent dark:focus:border-white/40"
      />
      <div className="flex items-center gap-3 self-end">
        {state?.error && (
          <span role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.error}
          </span>
        )}
        <button
          type="submit"
          disabled={isPending}
          className="flex h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {isPending ? "Posting…" : "Post"}
        </button>
      </div>
    </form>
  );
}

"use client";

import { useState, useTransition } from "react";
import { disconnect } from "./actions";

/** Removes an accepted connection. Used in the connections list. */
export function DisconnectButton({ otherId }: { otherId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await disconnect(otherId);
            if (result.error) setError(result.error);
          });
        }}
        className="rounded-full border border-black/[.12] px-3 py-1 text-sm text-zinc-500 transition-colors hover:bg-black/[.04] hover:text-red-600 disabled:opacity-50 dark:border-white/[.16] dark:hover:bg-white/[.08]"
      >
        {isPending ? "…" : "Disconnect"}
      </button>
      {error && (
        <span role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </span>
  );
}

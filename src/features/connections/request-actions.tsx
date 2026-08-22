"use client";

import { useState, useTransition } from "react";
import { respondToRequest } from "./actions";

/** Accept/Decline buttons for one incoming request. */
export function RequestActions({ requestId }: { requestId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function respond(status: "accepted" | "declined") {
    setError(null);
    startTransition(async () => {
      const result = await respondToRequest(requestId, status);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex items-center gap-2">
      <button
        disabled={isPending}
        onClick={() => respond("accepted")}
        className="flex h-9 items-center rounded-full bg-foreground px-4 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        Accept
      </button>
      <button
        disabled={isPending}
        onClick={() => respond("declined")}
        className="flex h-9 items-center rounded-full border border-black/[.12] px-4 text-sm font-medium transition-colors hover:bg-black/[.04] disabled:opacity-60 dark:border-white/[.16] dark:hover:bg-white/[.08]"
      >
        Decline
      </button>
      {error && (
        <span role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </div>
  );
}

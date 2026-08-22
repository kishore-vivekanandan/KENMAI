"use client";

import { useRouter } from "next/navigation";
import { useTransition, useState } from "react";
import { startConversation } from "@/features/messaging/actions";

export function MessageButton({ otherId }: { otherId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    setError(null);
    startTransition(async () => {
      const result = await startConversation(otherId);
      if (result.error) {
        setError(result.error);
        return;
      }
      if ("conversationId" in result) {
        router.push(`/messages/${result.conversationId}`);
      }
    });
  }

  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: "0.25rem" }}>
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        className="k-btn-outline"
      >
        {isPending ? "Opening…" : "Message"}
      </button>
      {error && (
        <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626" }}>{error}</span>
      )}
    </span>
  );
}

"use client";

import { useRef, useState, useTransition } from "react";
import { sendMessage } from "./actions";

export function MessageComposer({ conversationId }: { conversationId: string }) {
  const [body, setBody] = useState("");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function submit() {
    const trimmed = body.trim();
    if (!trimmed || isPending) return;
    setError(null);
    const optimisticBody = trimmed;
    setBody("");
    startTransition(async () => {
      const result = await sendMessage(conversationId, optimisticBody);
      if (result.error) {
        setError(result.error);
        setBody(optimisticBody);
      }
    });
    textareaRef.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="k-msg-composer">
      <textarea
        ref={textareaRef}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={onKeyDown}
        rows={1}
        maxLength={2000}
        placeholder="Write a message… (Enter to send)"
        className="k-input"
        style={{ flex: 1, resize: "none", minHeight: "40px" }}
      />
      <button
        type="button"
        onClick={submit}
        disabled={isPending || !body.trim()}
        className="k-btn-primary"
        style={{ height: "40px", fontSize: "0.85rem", flexShrink: 0 }}
      >
        Send
      </button>
      {error && (
        <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626", position: "absolute", bottom: "-1.2rem", left: 0 }}>
          {error}
        </span>
      )}
    </div>
  );
}

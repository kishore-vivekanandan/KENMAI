"use client";

import { useEffect, useRef, useState } from "react";
import { MessageBubble } from "./message-bubble";
import type { Message } from "@/lib/types/messages";

const POLL_INTERVAL = 5_000;

export function MessageThread({
  conversationId,
  initialMessages,
  currentUserId,
}: {
  conversationId: string;
  initialMessages: Message[];
  currentUserId: string;
}) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastCreatedAt = useRef<string | null>(
    initialMessages[initialMessages.length - 1]?.created_at ?? null
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMessages(initialMessages);
    lastCreatedAt.current = initialMessages[initialMessages.length - 1]?.created_at ?? null;
  }, [initialMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Poll via our own API route — no direct Supabase calls from browser
  useEffect(() => {
    async function poll() {
      try {
        const params = new URLSearchParams({ conversation_id: conversationId });
        if (lastCreatedAt.current) params.set("after", lastCreatedAt.current);

        const res = await fetch(`/api/messages?${params}`);
        if (!res.ok) return;
        const data: Message[] = await res.json();
        if (data.length > 0) {
          lastCreatedAt.current = data[data.length - 1].created_at;
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const newMsgs = data.filter((m) => !existingIds.has(m.id));
            return newMsgs.length > 0 ? [...prev, ...newMsgs] : prev;
          });
        }
      } catch { /* non-fatal */ }
    }

    const id = setInterval(poll, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [conversationId]);

  if (messages.length === 0) {
    return (
      <div className="k-msg-thread" style={{ justifyContent: "center", alignItems: "center" }}>
        <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
          No messages yet. Say hello!
        </p>
      </div>
    );
  }

  return (
    <div className="k-msg-thread">
      {messages.map((m) => (
        <MessageBubble key={m.id} message={m} currentUserId={currentUserId} />
      ))}
      <div ref={bottomRef} />
    </div>
  );
}

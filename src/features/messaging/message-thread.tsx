"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { MessageBubble } from "./message-bubble";
import type { Message } from "@/lib/types/messages";

const POLL_INTERVAL = 5_000; // 5 seconds for active conversation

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
  const lastIdRef = useRef<string | null>(initialMessages[initialMessages.length - 1]?.id ?? null);

  useEffect(() => {
    setMessages(initialMessages);
    lastIdRef.current = initialMessages[initialMessages.length - 1]?.id ?? null;
  }, [initialMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Poll for new messages every 5s while the thread is open
  useEffect(() => {
    async function poll() {
      try {
        const supabase = createClient();
        const query = supabase
          .from("messages")
          .select("id, conversation_id, sender_id, body, created_at")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: true });

        // Only fetch messages newer than the last one we have
        if (lastIdRef.current) {
          const lastMsg = messages[messages.length - 1];
          if (lastMsg) {
            query.gt("created_at", lastMsg.created_at);
          }
        }

        const { data } = await query;
        if (data && data.length > 0) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const newMsgs = data.filter((m) => !existingIds.has(m.id));
            if (newMsgs.length === 0) return prev;
            lastIdRef.current = newMsgs[newMsgs.length - 1].id;
            return [...prev, ...newMsgs];
          });
        }
      } catch { /* non-fatal */ }
    }

    const id = setInterval(poll, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [conversationId, messages]);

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

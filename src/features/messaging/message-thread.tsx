"use client";

import { useEffect, useRef, useState } from "react";
import { createRealtimeClient } from "@/lib/supabase/client";
import { MessageBubble } from "./message-bubble";
import type { Message } from "@/lib/types/messages";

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

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Realtime — no server-side filter; filter client-side by conversation_id
  useEffect(() => {
    const supabase = createRealtimeClient();

    const channel = supabase
      .channel(`thread-${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const msg = payload.new as Message;
          // Client-side filter — only handle messages for this conversation
          if (msg.conversation_id !== conversationId) return;
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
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

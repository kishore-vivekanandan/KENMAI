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

  // Keep messages in sync when initialMessages prop updates (panel re-open)
  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  // Scroll to bottom whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Realtime subscription with authenticated client
  useEffect(() => {
    let supabaseInstance: Awaited<ReturnType<typeof createRealtimeClient>> | null = null;

    async function subscribe() {
      const supabase = await createRealtimeClient();
      supabaseInstance = supabase;

      supabase
        .channel(`thread-${conversationId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${conversationId}`,
          },
          (payload) => {
            setMessages((prev) => {
              if (prev.some((m) => m.id === (payload.new as Message).id)) return prev;
              return [...prev, payload.new as Message];
            });
          }
        )
        .subscribe();
    }

    subscribe();

    return () => {
      if (supabaseInstance) {
        supabaseInstance.removeAllChannels();
      }
    };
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

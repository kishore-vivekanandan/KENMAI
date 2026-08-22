"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createClient, createRealtimeClient } from "@/lib/supabase/client";
import { markAllRead } from "@/features/notifications/actions";
import { ConversationListItem } from "./conversation-list-item";
import { MessageThread } from "./message-thread";
import { MessageComposer } from "./message-composer";
import type { Conversation, Message } from "@/lib/types/messages";

function IconChat() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  );
}

export function MessagesButton({
  initialCount,
  initialConversations,
  userId,
}: {
  initialCount: number;
  initialConversations: Conversation[];
  userId: string;
}) {
  const [count, setCount] = useState(initialCount);
  const [convs] = useState<Conversation[]>(initialConversations);
  const [open, setOpen] = useState(false);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [activeMessages, setActiveMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [, startTransition] = useTransition();
  const panelRef = useRef<HTMLDivElement>(null);

  // Realtime badge — new direct_message notifications
  useEffect(() => {
    let instance: Awaited<ReturnType<typeof createRealtimeClient>> | null = null;

    async function subscribe() {
      const supabase = await createRealtimeClient();
      instance = supabase;
      supabase
        .channel("msg-badge")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `recipient_id=eq.${userId}` },
          (payload) => {
            const n = payload.new as { type: string };
            if (n.type === "direct_message") setCount((c) => c + 1);
          }
        )
        .subscribe();
    }

    subscribe();
    return () => { instance?.removeAllChannels(); };
  }, [userId]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  async function handleSelectConv(conv: Conversation) {
    // Load messages FIRST, then show thread so it renders with data
    setLoadingMessages(true);
    const supabase = createClient();
    const { data } = await supabase
      .from("messages")
      .select("id, conversation_id, sender_id, body, created_at")
      .eq("conversation_id", conv.id)
      .order("created_at", { ascending: true });
    setActiveMessages((data as Message[]) ?? []);
    setActiveConv(conv);
    setLoadingMessages(false);

    if (count > 0) {
      setCount(0);
      startTransition(async () => { await markAllRead(); });
    }
  }

  function handleOpen() {
    setOpen((v) => !v);
    if (!open && count > 0) {
      setCount(0);
      startTransition(async () => { await markAllRead(); });
    }
  }

  return (
    <div style={{ position: "relative" }} ref={panelRef}>
      <button
        type="button"
        className="k-nav-icon-btn"
        onClick={handleOpen}
        aria-label={`Messages${count > 0 ? ` (${count} unread)` : ""}`}
        title="Messages"
      >
        <IconChat />
        {count > 0 && (
          <span className="k-badge">{count > 9 ? "9+" : count}</span>
        )}
      </button>

      {open && (
        <>
          <div className="k-side-panel-overlay" onClick={() => setOpen(false)} />
          <div className="k-side-panel">
            {/* Header */}
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "1rem 1.1rem 0.75rem",
              borderBottom: "1px solid var(--card-border)",
              flexShrink: 0,
            }}>
              {activeConv ? (
                <button
                  type="button"
                  onClick={() => { setActiveConv(null); setActiveMessages([]); }}
                  style={{ display: "flex", alignItems: "center", gap: "0.4rem", background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: "0.82rem", fontFamily: "inherit", padding: 0 }}
                >
                  ← {activeConv.other.display_name ?? "Back"}
                </button>
              ) : (
                <span style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--text-primary)" }}>Messages</span>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontSize: "1.4rem", lineHeight: 1, padding: "0 0.25rem", fontFamily: "inherit" }}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            {/* Content */}
            {activeConv ? (
              <div style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", padding: "0 1rem 1rem" }}>
                {loadingMessages ? (
                  <div className="k-msg-thread" style={{ justifyContent: "center", alignItems: "center" }}>
                    <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Loading…</p>
                  </div>
                ) : (
                  <MessageThread
                    conversationId={activeConv.id}
                    initialMessages={activeMessages}
                    currentUserId={userId}
                  />
                )}
                <MessageComposer conversationId={activeConv.id} />
              </div>
            ) : (
              <div style={{ flex: 1, overflowY: "auto" }}>
                {convs.length === 0 ? (
                  <p style={{ padding: "2rem 1rem", fontSize: "0.85rem", color: "var(--text-muted)", textAlign: "center" }}>
                    No conversations yet.
                  </p>
                ) : (
                  convs.map((conv) => (
                    <ConversationListItem
                      key={conv.id}
                      conv={conv}
                      onClick={() => handleSelectConv(conv)}
                    />
                  ))
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

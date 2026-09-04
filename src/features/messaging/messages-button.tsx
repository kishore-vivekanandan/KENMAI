"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { markConversationRead } from "@/features/notifications/actions";
import { startConversation } from "@/features/messaging/actions";
import { ConversationListItem } from "./conversation-list-item";
import { MessageThread } from "./message-thread";
import { MessageComposer } from "./message-composer";
import type { Conversation, Message } from "@/lib/types/messages";

type AdminProfile = { id: string; display_name: string | null; avatar_url: string | null; headline: string | null };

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
  adminProfile,
}: {
  initialCount: number;
  initialConversations: Conversation[];
  userId: string;
  adminProfile: AdminProfile | null;
}) {
  const [count, setCount] = useState(initialCount);
  const [convs, setConvs] = useState<Conversation[]>(initialConversations);
  const [open, setOpen] = useState(false);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [activeMessages, setActiveMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [, startTransition] = useTransition();
  const panelRef = useRef<HTMLDivElement>(null);

  // Poll for unread message count every 20s; refresh conv list when count changes
  useEffect(() => {
    const prevCount = { current: initialCount };

    async function poll() {
      try {
        const res = await fetch("/api/notifications/count");
        if (!res.ok) return;
        const { messages } = await res.json();
        if (messages !== prevCount.current) {
          prevCount.current = messages;
          setCount(messages);
          // Refresh conversation list so new unread dots appear
          const convRes = await fetch("/api/conversations");
          if (convRes.ok) {
            const updated: Conversation[] = await convRes.json();
            setConvs(updated);
          }
        }
      } catch { /* non-fatal */ }
    }

    const id = setInterval(poll, 20_000);
    return () => clearInterval(id);
  }, [userId, initialCount]);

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
    setLoadingMessages(true);
    try {
      const res = await fetch(`/api/messages?conversation_id=${conv.id}`);
      const data: Message[] = res.ok ? await res.json() : [];
      setActiveMessages(data);
    } catch {
      setActiveMessages([]);
    }
    setActiveConv(conv);
    setLoadingMessages(false);

    // Always mark read and re-sync badge — has_unread may be stale if
    // messages arrived after the page was server-rendered
    setConvs((prev) => prev.map((c) => c.id === conv.id ? { ...c, has_unread: false } : c));
    startTransition(async () => {
      await markConversationRead(conv.id);
      try {
        const res = await fetch("/api/notifications/count");
        if (res.ok) {
          const { messages } = await res.json();
          setCount(messages);
        }
      } catch { /* non-fatal */ }
    });
  }

  async function handleAdminClick() {
    if (!adminProfile) return;
    // If conversation already exists in the list, open it directly
    const existing = convs.find((c) => c.other.id === adminProfile.id);
    if (existing) { handleSelectConv(existing); return; }

    // Otherwise create the conversation first
    setAdminLoading(true);
    const result = await startConversation(adminProfile.id);
    setAdminLoading(false);
    if ("conversationId" in result) {
      // Build a synthetic conversation object to open the thread
      setActiveConv({
        id: result.conversationId,
        participant_a: userId,
        participant_b: adminProfile.id,
        last_message_at: null,
        created_at: new Date().toISOString(),
        other: { ...adminProfile, last_active_at: null, presence_enabled: true, is_verified: false },
        last_message_body: null,
        has_unread: false,
        other_presence: null,
      });
      setActiveMessages([]);
    }
  }

  function handleOpen() {
    setOpen((v) => !v);
  }

  const adminIsInConvList = adminProfile
    ? convs.some((c) => c.other.id === adminProfile.id)
    : false;
  const adminName = adminProfile?.display_name ?? "Kaenmai";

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
                {/* Pinned admin entry — always first */}
                {adminProfile && !adminIsInConvList && (
                  <>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={handleAdminClick}
                      onKeyDown={(e) => e.key === "Enter" && handleAdminClick()}
                      className="k-conv-item"
                      style={{ opacity: adminLoading ? 0.6 : 1, cursor: "pointer" }}
                    >
                      {adminProfile.avatar_url ? (
                        <Image src={adminProfile.avatar_url} alt="" width={40} height={40} style={{ borderRadius: "999px", flexShrink: 0 }} />
                      ) : (
                        <div className="k-avatar-fallback" style={{ width: 40, height: 40, fontSize: "0.95rem", flexShrink: 0 }}>
                          {adminName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "0.5rem" }}>
                          <span style={{ fontWeight: 600, fontSize: "0.88rem", color: "var(--text-primary)" }}>
                            {adminName}
                          </span>
                          <span style={{ fontSize: "0.68rem", color: "var(--teal)", flexShrink: 0, fontWeight: 500 }}>
                            Support
                          </span>
                        </div>
                        <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.1rem 0 0" }}>
                          {adminLoading ? "Opening…" : "Questions, feedback, bug reports"}
                        </p>
                      </div>
                    </div>
                    {convs.length > 0 && (
                      <div style={{ height: "1px", background: "var(--card-border)", margin: "0 1rem" }} />
                    )}
                  </>
                )}

                {convs.length === 0 && !adminProfile ? (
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

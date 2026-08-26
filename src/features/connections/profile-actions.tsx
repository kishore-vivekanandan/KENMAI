"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import {
  cancelConnectionRequest,
  disconnect,
  followUser,
  respondToRequest,
  sendConnectionRequest,
  unfollowUser,
} from "@/features/connections/actions";
import { blockUser, unblockUser } from "@/features/blocks/actions";
import { ReportModal } from "@/features/reports/report-modal";
import { startConversation } from "@/features/messaging/actions";
import type { Relationship } from "@/lib/types/connections";

// Inline message button — opens the side panel or navigates to /messages
// We reuse the existing MessageButton behaviour by delegating to startConversation
function useMessage(otherId: string) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function send() {
    setError(null);
    startTransition(async () => {
      const result = await startConversation(otherId);
      if ("error" in result && result.error) {
        setError(result.error);
      } else if ("conversationId" in result) {
        window.location.href = `/messages/${result.conversationId}`;
      }
    });
  }

  return { send, isPending, error };
}

export function ProfileActions({
  targetId,
  targetName,
  initial,
  atConnectionLimit = false,
  atFollowingLimit = false,
  canMessage = false,
  initialBlocked = false,
}: {
  targetId: string;
  targetName: string;
  initial: Relationship;
  atConnectionLimit?: boolean;
  atFollowingLimit?: boolean;
  canMessage?: boolean;
  initialBlocked?: boolean;
}) {
  const [rel, setRel] = useState(initial);
  const [blocked, setBlocked] = useState(initialBlocked);
  const [isPending, startTransitionFn] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showNote, setShowNote] = useState(false);
  const [note, setNote] = useState("");
  const [connDropOpen, setConnDropOpen] = useState(false);
  const [moreDropOpen, setMoreDropOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const connRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  const { send: sendMsg, isPending: msgPending, error: msgError } = useMessage(targetId);

  // Close dropdowns on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (connRef.current && !connRef.current.contains(e.target as Node)) setConnDropOpen(false);
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreDropOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function run(fn: () => Promise<{ error: string | null }>, onSuccess?: () => void) {
    setError(null);
    setConnDropOpen(false);
    startTransitionFn(async () => {
      const result = await fn();
      if (result.error) setError(result.error);
      else onSuccess?.();
    });
  }

  const { isFollowing, connection } = rel;
  const isConnected = connection?.status === "accepted";
  const isPendingOut = connection?.status === "pending" && connection.direction === "outgoing";
  const isPendingIn  = connection?.status === "pending" && connection.direction === "incoming";

  const dropItemStyle: React.CSSProperties = {
    display: "flex", alignItems: "center", gap: "0.5rem", width: "100%",
    padding: "0.6rem 0.9rem", background: "none", border: "none", cursor: "pointer",
    fontSize: "0.85rem", color: "var(--text-primary)", fontFamily: "inherit", textAlign: "left",
  };

  const dropStyle: React.CSSProperties = {
    position: "absolute", top: "calc(100% + 4px)", left: 0, zIndex: 50,
    background: "#fff", border: "1.5px solid var(--card-border)", borderRadius: "10px",
    boxShadow: "0 8px 24px rgba(0,0,0,0.10)", minWidth: 160, overflow: "hidden",
  };

  if (blocked) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <button type="button" disabled={isPending} className="k-btn-ghost"
          style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}
          onClick={() => run(() => unblockUser(targetId), () => setBlocked(false))}>
          {isPending ? "…" : "Unblock"}
        </button>
        {error && <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626" }}>{error}</span>}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>

        {/* ── Primary: Message (connected only) ─── */}
        {(isConnected || targetId === process.env.NEXT_PUBLIC_ADMIN_PROFILE_ID) && canMessage && (
          <button type="button" className="k-btn-primary"
            disabled={msgPending} onClick={sendMsg}
            style={{ height: "38px", fontSize: "0.875rem" }}>
            {msgPending ? "Opening…" : "Message"}
          </button>
        )}

        {/* ── Primary: Connection state dropdown ─── */}
        {isConnected && (
          <div style={{ position: "relative" }} ref={connRef}>
            <button type="button" className="k-btn-outline" disabled={isPending}
              onClick={() => setConnDropOpen(v => !v)}
              style={{ display: "flex", alignItems: "center", gap: "0.4rem", height: "38px", fontSize: "0.875rem" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="20 6 9 17 4 12"/></svg>
              <span style={{ color: "var(--teal)", fontWeight: 600 }}>Connected</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            {connDropOpen && (
              <div style={dropStyle}>
                {isFollowing && (
                  <button type="button" style={dropItemStyle}
                    onClick={() => run(() => unfollowUser(targetId), () => setRel(r => ({ ...r, isFollowing: false })))}>
                    Unfollow
                  </button>
                )}
                {!isFollowing && !atFollowingLimit && (
                  <button type="button" style={dropItemStyle}
                    onClick={() => run(() => followUser(targetId), () => setRel(r => ({ ...r, isFollowing: true })))}>
                    Follow
                  </button>
                )}
                <div style={{ height: "1px", background: "var(--card-border)" }} />
                <button type="button" style={{ ...dropItemStyle, color: "#dc2626" }}
                  onClick={() => run(() => disconnect(targetId), () => setRel(r => ({ ...r, connection: null })))}>
                  Disconnect
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── Primary: Follow toggle (not connected) ─── */}
        {!isConnected && !isPendingIn && !isPendingOut && (
          isFollowing ? (
            <div style={{ position: "relative" }} ref={connRef}>
              <button type="button" className="k-btn-outline" disabled={isPending}
                onClick={() => setConnDropOpen(v => !v)}
                style={{ display: "flex", alignItems: "center", gap: "0.4rem", height: "38px", fontSize: "0.875rem" }}>
                Following
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              {connDropOpen && (
                <div style={dropStyle}>
                  <button type="button" style={dropItemStyle}
                    onClick={() => run(() => unfollowUser(targetId), () => setRel(r => ({ ...r, isFollowing: false })))}>
                    Unfollow
                  </button>
                </div>
              )}
            </div>
          ) : (
            !atFollowingLimit && (
              <button type="button" className="k-btn-outline" disabled={isPending}
                style={{ height: "38px", fontSize: "0.875rem" }}
                onClick={() => run(() => followUser(targetId), () => setRel(r => ({ ...r, isFollowing: true })))}>
                Follow
              </button>
            )
          )
        )}

        {/* ── Primary: Connect ─── */}
        {!connection && !showNote && (
          <button type="button" className="k-btn-primary" disabled={isPending || atConnectionLimit}
            style={{ height: "38px", fontSize: "0.875rem" }}
            title={atConnectionLimit ? "You've reached your 150 connections limit." : undefined}
            onClick={() => setShowNote(true)}>
            Connect
          </button>
        )}

        {/* ── Pending outgoing ─── */}
        {isPendingOut && (
          <div style={{ position: "relative" }} ref={connRef}>
            <button type="button" className="k-btn-outline" disabled={isPending}
              onClick={() => setConnDropOpen(v => !v)}
              style={{ display: "flex", alignItems: "center", gap: "0.4rem", height: "38px", fontSize: "0.875rem", color: "var(--text-muted)" }}>
              Pending
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            {connDropOpen && (
              <div style={dropStyle}>
                <button type="button" style={dropItemStyle}
                  onClick={() => run(() => cancelConnectionRequest(connection!.id, targetId), () => setRel(r => ({ ...r, connection: null })))}>
                  Cancel request
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── Pending incoming ─── */}
        {isPendingIn && (
          <>
            <button type="button" className="k-btn-primary" disabled={isPending}
              style={{ height: "38px", fontSize: "0.875rem" }}
              onClick={() => run(() => respondToRequest(connection!.id, "accepted"), () => setRel(r => ({ ...r, connection: { ...r.connection!, status: "accepted" } })))}>
              Accept
            </button>
            <button type="button" className="k-btn-outline" disabled={isPending}
              style={{ height: "38px", fontSize: "0.875rem" }}
              onClick={() => run(() => respondToRequest(connection!.id, "declined"), () => setRel(r => ({ ...r, connection: { ...r.connection!, status: "declined" } })))}>
              Decline
            </button>
          </>
        )}

        {connection?.status === "declined" && (
          <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>Connection declined</span>
        )}

        {/* ── Secondary: ··· menu (Block + Report) ─── */}
        <div style={{ position: "relative", marginLeft: "auto" }} ref={moreRef}>
          <button type="button" onClick={() => setMoreDropOpen(v => !v)} aria-label="More options"
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: "0.25rem 0.4rem", borderRadius: "6px", fontSize: "1.1rem", fontFamily: "inherit", lineHeight: 1 }}>
            ···
          </button>
          {moreDropOpen && (
            <div style={{ ...dropStyle, left: "auto", right: 0, minWidth: 140 }}>
              <button type="button" style={dropItemStyle}
                onClick={() => { setMoreDropOpen(false); run(() => blockUser(targetId), () => setBlocked(true)); }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                Block
              </button>
              <button type="button" style={dropItemStyle}
                onClick={() => { setMoreDropOpen(false); setReporting(true); }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
                Report user
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Connect note composer */}
      {showNote && !connection && (
        <div className="k-card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <label className="k-label" style={{ textTransform: "none", fontSize: "0.875rem" }}>
            Add a note to {targetName}
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} rows={3}
              placeholder="Hi — we both spent time at the same company. I'd love to connect."
              className="k-input" style={{ marginTop: "0.4rem", resize: "none" }} />
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <button type="button" className="k-btn-primary" disabled={isPending || atConnectionLimit}
              onClick={() => run(async () => {
                const result = await sendConnectionRequest(targetId, note);
                if (!result.error) setShowNote(false);
                return result;
              }, () => setRel(r => ({ ...r, connection: { id: "", status: "pending", direction: "outgoing", note } })))}>
              {isPending ? "Sending…" : "Send request"}
            </button>
            <button type="button" className="k-btn-ghost" onClick={() => setShowNote(false)} disabled={isPending}>Cancel</button>
          </div>
        </div>
      )}

      {(error || msgError) && (
        <span role="alert" style={{ fontSize: "0.82rem", color: "#dc2626" }}>{error ?? msgError}</span>
      )}

      {reporting && (
        <ReportModal target={{ type: "user", id: targetId }} onClose={() => setReporting(false)} />
      )}
    </div>
  );
}

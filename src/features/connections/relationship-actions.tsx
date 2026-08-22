"use client";

import { useState, useTransition } from "react";
import {
  cancelConnectionRequest,
  disconnect,
  followUser,
  respondToRequest,
  sendConnectionRequest,
  unfollowUser,
} from "./actions";
import type { Relationship } from "@/lib/types/connections";

export function RelationshipActions({
  targetId,
  targetName,
  initial,
  atConnectionLimit = false,
  atFollowingLimit = false,
}: {
  targetId: string;
  targetName: string;
  initial: Relationship;
  atConnectionLimit?: boolean;
  atFollowingLimit?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showNote, setShowNote] = useState(false);
  const [note, setNote] = useState("");

  function run(fn: () => Promise<{ error: string | null }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result.error) setError(result.error);
    });
  }

  const { isFollowing, connection } = initial;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.6rem" }}>
        {/* Follow toggle */}
        {isFollowing ? (
          <button
            className="k-btn-outline"
            disabled={isPending}
            onClick={() => run(() => unfollowUser(targetId))}
          >
            Following
          </button>
        ) : (
          <button
            className="k-btn-outline"
            disabled={isPending || atFollowingLimit}
            title={atFollowingLimit ? "You've reached your following limit. Unfollow someone to make room." : undefined}
            onClick={() => run(() => followUser(targetId))}
          >
            Follow
          </button>
        )}

        {/* Connection states */}
        {!connection && !showNote && (
          <button
            className="k-btn-primary"
            disabled={isPending || atConnectionLimit}
            title={atConnectionLimit ? "You've reached your 150 connections. Disconnect someone to make room." : undefined}
            onClick={() => setShowNote(true)}
          >
            Connect
          </button>
        )}

        {connection?.status === "accepted" && (
          <>
            <span style={{
              display: "inline-flex", alignItems: "center", gap: "0.3rem",
              fontSize: "0.85rem", fontWeight: 600, color: "var(--teal)",
              padding: "0 0.25rem",
            }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              Connected
            </span>
            <button
              className="k-btn-outline"
              disabled={isPending}
              onClick={() => run(() => disconnect(targetId))}
            >
              Disconnect
            </button>
          </>
        )}

        {connection?.status === "pending" && connection.direction === "outgoing" && (
          <>
            <span style={{ fontSize: "0.85rem", color: "var(--text-muted)", padding: "0 0.25rem" }}>
              Request sent
            </span>
            <button
              className="k-btn-outline"
              disabled={isPending}
              onClick={() => run(() => cancelConnectionRequest(connection.id, targetId))}
            >
              Cancel
            </button>
          </>
        )}

        {connection?.status === "pending" && connection.direction === "incoming" && (
          <>
            <button
              className="k-btn-primary"
              disabled={isPending}
              onClick={() => run(() => respondToRequest(connection.id, "accepted"))}
            >
              Accept
            </button>
            <button
              className="k-btn-outline"
              disabled={isPending}
              onClick={() => run(() => respondToRequest(connection.id, "declined"))}
            >
              Decline
            </button>
          </>
        )}

        {connection?.status === "declined" && (
          <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>Connection declined</span>
        )}
      </div>

      {/* Connect note composer */}
      {showNote && !connection && (
        <div className="k-card" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          <label className="k-label" style={{ textTransform: "none", fontSize: "0.875rem" }}>
            Add a note to {targetName}
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={280}
              rows={3}
              placeholder={`Hi — we both spent time at the same company. I'd love to connect.`}
              className="k-input"
              style={{ marginTop: "0.4rem", resize: "none" }}
            />
          </label>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <button
              className="k-btn-primary"
              disabled={isPending || atConnectionLimit}
              onClick={() =>
                run(async () => {
                  const result = await sendConnectionRequest(targetId, note);
                  if (!result.error) setShowNote(false);
                  return result;
                })
              }
            >
              {isPending ? "Sending…" : "Send request"}
            </button>
            <button
              className="k-btn-ghost"
              onClick={() => setShowNote(false)}
              disabled={isPending}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <span role="alert" style={{ fontSize: "0.82rem", color: "#dc2626" }}>{error}</span>
      )}
    </div>
  );
}

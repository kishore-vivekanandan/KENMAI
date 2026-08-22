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

const btnPrimary =
  "flex h-10 items-center justify-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-60";
const btnOutline =
  "flex h-10 items-center justify-center rounded-full border border-solid border-black/[.12] px-5 text-sm font-medium transition-colors hover:bg-black/[.04] disabled:opacity-60 dark:border-white/[.16] dark:hover:bg-white/[.08]";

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
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {/* Follow toggle */}
        {isFollowing ? (
          <button
            className={btnOutline}
            disabled={isPending}
            onClick={() => run(() => unfollowUser(targetId))}
          >
            Following
          </button>
        ) : (
          <button
            className={btnOutline}
            disabled={isPending || atFollowingLimit}
            title={
              atFollowingLimit
                ? "You've reached your following limit. Unfollow someone to make room."
                : undefined
            }
            onClick={() => run(() => followUser(targetId))}
          >
            Follow
          </button>
        )}

        {/* Connection states */}
        {!connection && !showNote && (
          <button
            className={btnPrimary}
            disabled={isPending || atConnectionLimit}
            title={
              atConnectionLimit
                ? "You've reached your 150 connections. Disconnect someone to make room."
                : undefined
            }
            onClick={() => setShowNote(true)}
          >
            Connect
          </button>
        )}

        {connection?.status === "accepted" && (
          <>
            <span className="text-sm font-medium text-green-600 dark:text-green-400">
              ✓ Connected
            </span>
            <button
              className={btnOutline}
              disabled={isPending}
              onClick={() => run(() => disconnect(targetId))}
            >
              Disconnect
            </button>
          </>
        )}

        {connection?.status === "pending" &&
          connection.direction === "outgoing" && (
            <>
              <span className="text-sm text-zinc-500">Request sent</span>
              <button
                className={btnOutline}
                disabled={isPending}
                onClick={() =>
                  run(() => cancelConnectionRequest(connection.id, targetId))
                }
              >
                Cancel
              </button>
            </>
          )}

        {connection?.status === "pending" &&
          connection.direction === "incoming" && (
            <>
              <button
                className={btnPrimary}
                disabled={isPending}
                onClick={() =>
                  run(() => respondToRequest(connection.id, "accepted"))
                }
              >
                Accept
              </button>
              <button
                className={btnOutline}
                disabled={isPending}
                onClick={() =>
                  run(() => respondToRequest(connection.id, "declined"))
                }
              >
                Decline
              </button>
            </>
          )}

        {connection?.status === "declined" && (
          <span className="text-sm text-zinc-500">Connection declined</span>
        )}
      </div>

      {/* Connect note composer */}
      {showNote && !connection && (
        <div className="flex flex-col gap-2 rounded-xl border border-black/[.08] p-4 dark:border-white/[.12]">
          <label className="text-sm font-medium">
            Add a note to {targetName}
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={280}
              rows={3}
              placeholder="Hi — we both spent time at SAP. I'd love to connect."
              className="mt-1 w-full rounded-lg border border-black/[.12] bg-white px-3 py-2 text-sm outline-none focus:border-black/40 dark:border-white/[.16] dark:bg-transparent dark:focus:border-white/40"
            />
          </label>
          <div className="flex items-center gap-3">
            <button
              className={btnPrimary}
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
              className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              onClick={() => setShowNote(false)}
              disabled={isPending}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <span role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </div>
  );
}

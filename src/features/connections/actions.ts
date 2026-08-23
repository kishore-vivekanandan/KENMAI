"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";
import { CONNECTION_LIMIT, FOLLOWING_LIMIT } from "@/lib/constants";
import type { ConnectionStatus } from "@/lib/types/connections";

export type ActionResult = { error: string } | { error: null };

const NOTE_MAX = 280;

async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

/** Count the current user's accepted connections (either side of the pair). */
async function connectionCount(
  supabase: Awaited<ReturnType<typeof createClient>>,
  uid: string,
): Promise<number> {
  const { count } = await supabase
    .from("connection_requests")
    .select("id", { count: "exact", head: true })
    .eq("status", "accepted")
    .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`);
  return count ?? 0;
}

export async function followUser(targetId: string): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };
  if (uid === targetId) return { error: "You can't follow yourself." };

  const supabase = createClient();
  const { error } = await supabase
    .from("follows")
    .insert({ follower_id: uid, followee_id: targetId });
  if (error) {
    if (error.message.includes("following_limit_reached")) {
      return {
        error: `You can follow up to ${FOLLOWING_LIMIT.toLocaleString()} people. Unfollow someone to make room.`,
      };
    }
    return { error: error.message };
  }

  revalidatePath(`/people/${targetId}`);
  return { error: null };
}

export async function unfollowUser(targetId: string): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = createClient();
  const { error } = await supabase
    .from("follows")
    .delete()
    .eq("follower_id", uid)
    .eq("followee_id", targetId);
  if (error) return { error: error.message };

  revalidatePath(`/people/${targetId}`);
  return { error: null };
}

export async function sendConnectionRequest(
  targetId: string,
  note: string,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };
  if (uid === targetId) return { error: "You can't connect with yourself." };

  const trimmed = note.trim().slice(0, NOTE_MAX);

  const supabase = createClient();

  // Soft pre-check: no point requesting a connection you couldn't accept.
  if ((await connectionCount(supabase, uid)) >= CONNECTION_LIMIT) {
    return {
      error: `You've reached your ${CONNECTION_LIMIT} connections. Disconnect someone to make room.`,
    };
  }

  const { error } = await supabase.from("connection_requests").insert({
    requester_id: uid,
    addressee_id: targetId,
    note: trimmed.length > 0 ? trimmed : null,
  });
  if (error) return { error: error.message };

  revalidatePath(`/people/${targetId}`);
  return { error: null };
}

export async function respondToRequest(
  requestId: string,
  status: Extract<ConnectionStatus, "accepted" | "declined">,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = createClient();
  // The RPC enforces the 150-connection cap for both parties atomically.
  const { error } = await supabase.rpc("respond_to_connection_request", {
    p_user_id: uid,
    p_request_id: requestId,
    p_status: status,
  });
  if (error) {
    if (error.message.includes("your_connection_limit_reached")) {
      return {
        error: `You have ${CONNECTION_LIMIT} connections. Disconnect someone to accept this one.`,
      };
    }
    if (error.message.includes("their_connection_limit_reached")) {
      return {
        error: "This person has reached their connection limit.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/connections");
  return { error: null };
}

/** Removes an accepted connection. Either party may disconnect. */
export async function disconnect(otherId: string): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = createClient();

  // Remove the connection request row (either direction)
  const { error } = await supabase
    .from("connection_requests")
    .delete()
    .eq("status", "accepted")
    .or(
      `and(requester_id.eq.${uid},addressee_id.eq.${otherId}),and(requester_id.eq.${otherId},addressee_id.eq.${uid})`,
    );
  if (error) return { error: error.message };

  // Also remove mutual follows in both directions so neither party
  // continues to see the other's posts in their feed after disconnecting.
  await Promise.all([
    supabase.from("follows").delete().eq("follower_id", uid).eq("followee_id", otherId),
    supabase.from("follows").delete().eq("follower_id", otherId).eq("followee_id", uid),
  ]);

  revalidatePath("/connections");
  revalidatePath("/feed");
  revalidatePath(`/people/${otherId}`);
  return { error: null };
}

export async function cancelConnectionRequest(
  requestId: string,
  targetId: string,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = createClient();
  const { error } = await supabase
    .from("connection_requests")
    .delete()
    .eq("id", requestId)
    .eq("requester_id", uid);
  if (error) return { error: error.message };

  revalidatePath(`/people/${targetId}`);
  return { error: null };
}

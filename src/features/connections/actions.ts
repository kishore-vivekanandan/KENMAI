"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ConnectionStatus } from "@/lib/types/connections";

export type ActionResult = { error: string } | { error: null };

const NOTE_MAX = 280;

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function followUser(targetId: string): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };
  if (uid === targetId) return { error: "You can't follow yourself." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("follows")
    .insert({ follower_id: uid, followee_id: targetId });
  if (error) return { error: error.message };

  revalidatePath(`/people/${targetId}`);
  return { error: null };
}

export async function unfollowUser(targetId: string): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = await createClient();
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

  const supabase = await createClient();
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

  const supabase = await createClient();
  // RLS ensures only the addressee can update; scope by addressee_id defensively.
  const { error } = await supabase
    .from("connection_requests")
    .update({ status, responded_at: new Date().toISOString() })
    .eq("id", requestId)
    .eq("addressee_id", uid);
  if (error) return { error: error.message };

  revalidatePath("/connections");
  return { error: null };
}

export async function cancelConnectionRequest(
  requestId: string,
  targetId: string,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("connection_requests")
    .delete()
    .eq("id", requestId)
    .eq("requester_id", uid);
  if (error) return { error: error.message };

  revalidatePath(`/people/${targetId}`);
  return { error: null };
}

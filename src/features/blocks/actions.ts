"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error: string } | { error: null };

export async function blockUser(targetId: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };
  if (session.user.id === targetId) return { error: "You cannot block yourself." };

  const supabase = createClient();
  const { error } = await supabase.from("blocks").insert({
    blocker_id: session.user.id,
    blocked_id: targetId,
  });
  if (error) return { error: error.message };

  revalidatePath(`/people/${targetId}`);
  revalidatePath("/feed");
  return { error: null };
}

export async function unblockUser(targetId: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const supabase = createClient();
  const { error } = await supabase
    .from("blocks")
    .delete()
    .eq("blocker_id", session.user.id)
    .eq("blocked_id", targetId);
  if (error) return { error: error.message };

  revalidatePath(`/people/${targetId}`);
  revalidatePath("/profile");
  return { error: null };
}

export async function getMyBlocks(userId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("blocks")
    .select("blocked_id, created_at, blocked:profiles!blocks_blocked_id_fkey(id, display_name, avatar_url, headline)")
    .eq("blocker_id", userId)
    .order("created_at", { ascending: false });
  return (data ?? []) as unknown as {
    blocked_id: string;
    created_at: string;
    blocked: { id: string; display_name: string | null; avatar_url: string | null; headline: string | null } | null;
  }[];
}

export async function isBlocked(userId: string, targetId: string): Promise<boolean> {
  const supabase = createClient();
  const { data } = await supabase
    .from("blocks")
    .select("id")
    .or(`and(blocker_id.eq.${userId},blocked_id.eq.${targetId}),and(blocker_id.eq.${targetId},blocked_id.eq.${userId})`)
    .maybeSingle();
  return !!data;
}

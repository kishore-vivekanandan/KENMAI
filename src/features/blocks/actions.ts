"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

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

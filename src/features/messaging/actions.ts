"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error: string } | { error: null };

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function startConversation(
  otherId: string
): Promise<{ error: string } | { error: null; conversationId: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_or_create_conversation", {
    p_other_id: otherId,
  });
  if (error) {
    if (error.message.includes("not_connected"))
      return { error: "You must be connected to message this person." };
    if (error.message.includes("cannot_message_yourself"))
      return { error: "You cannot message yourself." };
    return { error: error.message };
  }
  revalidatePath("/messages");
  return { error: null, conversationId: data as string };
}

export async function sendMessage(
  conversationId: string,
  body: string
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };
  const trimmed = body.trim().slice(0, 2000);
  if (!trimmed) return { error: "Message cannot be empty." };

  const supabase = await createClient();
  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    sender_id: uid,
    body: trimmed,
  });
  if (error) return { error: error.message };
  // Do NOT revalidatePath here — Realtime delivers the new message to all
  // subscribers (including the sender) so the UI updates without a re-render.
  return { error: null };
}

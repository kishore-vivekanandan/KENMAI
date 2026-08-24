"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";

export type ActionResult = { error: string } | { error: null };

async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function startConversation(
  otherId: string
): Promise<{ error: string } | { error: null; conversationId: string }> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };
  const supabase = createClient();
  const { data, error } = await supabase.rpc("get_or_create_conversation", {
    p_user_id:  uid,
    p_other_id: otherId,
    p_admin_id: process.env.KAENMAI_ADMIN_PROFILE_ID ?? null,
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

  const supabase = createClient();
  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    sender_id: uid,
    body: trimmed,
  });
  if (error) return { error: error.message };
  return { error: null };
}

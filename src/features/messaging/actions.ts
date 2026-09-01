"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/constants";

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

  // Can't start a conversation with a suspended account.
  const { data: other } = await supabase
    .from("profiles")
    .select("account_status")
    .eq("id", otherId)
    .maybeSingle();
  if (other && other.account_status !== "active") {
    return { error: "You cannot message this user." };
  }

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

  const limited = await checkRateLimit(supabase, RATE_LIMITS.sendMessage, uid);
  if (limited) return limited;

  // Find the other participant and check for blocks
  const { data: conv } = await supabase
    .from("conversations")
    .select("participant_a, participant_b")
    .eq("id", conversationId)
    .single();

  if (conv) {
    const otherId = conv.participant_a === uid ? conv.participant_b : conv.participant_a;
    const { data: block } = await supabase
      .from("blocks")
      .select("id")
      .or(`and(blocker_id.eq.${uid},blocked_id.eq.${otherId}),and(blocker_id.eq.${otherId},blocked_id.eq.${uid})`)
      .maybeSingle();
    if (block) return { error: "You cannot message this user." };

    // Can't message a suspended account.
    const { data: other } = await supabase
      .from("profiles")
      .select("account_status")
      .eq("id", otherId)
      .maybeSingle();
    if (other && other.account_status !== "active") {
      return { error: "You cannot message this user." };
    }
  }

  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    sender_id: uid,
    body: trimmed,
  });
  if (error) return { error: error.message };
  return { error: null };
}

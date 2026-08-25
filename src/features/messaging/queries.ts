import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Conversation, Message } from "@/lib/types/messages";

type ProfileShape = { id: string; display_name: string | null; avatar_url: string | null; headline: string | null };

export async function getConversations(userId: string): Promise<Conversation[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select(`id, participant_a, participant_b, last_message_at, created_at,
      profile_a:profiles!conversations_participant_a_fkey (id, display_name, avatar_url, headline),
      profile_b:profiles!conversations_participant_b_fkey (id, display_name, avatar_url, headline)`)
    .or(`participant_a.eq.${userId},participant_b.eq.${userId}`)
    .order("last_message_at", { ascending: false, nullsFirst: false });

  if (error || !data) return [];

  const convIds = data.map((c) => c.id);
  let lastMessages: Record<string, string> = {};
  let unreadConvIds = new Set<string>();
  if (convIds.length > 0) {
    const [{ data: msgs }, { data: unreadNotifs }] = await Promise.all([
      supabase
        .from("messages").select("conversation_id, body, created_at")
        .in("conversation_id", convIds).order("created_at", { ascending: false }),
      supabase
        .from("notifications")
        .select("entity_id")
        .eq("type", "direct_message").eq("recipient_id", userId).is("read_at", null),
    ]);
    if (msgs) {
      for (const m of msgs) {
        if (!lastMessages[m.conversation_id]) lastMessages[m.conversation_id] = m.body;
      }
    }
    // entity_id is the message id — look up which conversation each belongs to
    if (unreadNotifs && unreadNotifs.length > 0) {
      const msgIds = unreadNotifs.map((n) => n.entity_id).filter(Boolean);
      const { data: unreadMsgs } = await supabase
        .from("messages").select("conversation_id")
        .in("id", msgIds);
      if (unreadMsgs) {
        for (const m of unreadMsgs) unreadConvIds.add(m.conversation_id);
      }
    }
  }

  return data.map((c) => {
    const isA = c.participant_a === userId;
    const otherProfile = isA ? (c.profile_b as unknown as ProfileShape) : (c.profile_a as unknown as ProfileShape);
    return { id: c.id, participant_a: c.participant_a, participant_b: c.participant_b, last_message_at: c.last_message_at, created_at: c.created_at, other: otherProfile, last_message_body: lastMessages[c.id] ?? null, has_unread: unreadConvIds.has(c.id) };
  }) as Conversation[];
}

export async function getConversation(id: string, userId: string): Promise<Conversation | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select(`id, participant_a, participant_b, last_message_at, created_at,
      profile_a:profiles!conversations_participant_a_fkey (id, display_name, avatar_url, headline),
      profile_b:profiles!conversations_participant_b_fkey (id, display_name, avatar_url, headline)`)
    .eq("id", id).single();
  if (error || !data) return null;
  const isA = data.participant_a === userId;
  const otherProfile = isA ? (data.profile_b as unknown as ProfileShape) : (data.profile_a as unknown as ProfileShape);
  return { id: data.id, participant_a: data.participant_a, participant_b: data.participant_b, last_message_at: data.last_message_at, created_at: data.created_at, other: otherProfile, last_message_body: null, has_unread: false };
}

export async function getMessages(conversationId: string): Promise<Message[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("messages").select("id, conversation_id, sender_id, body, created_at")
    .eq("conversation_id", conversationId).order("created_at", { ascending: true });
  if (error) return [];
  return data ?? [];
}

export async function markConversationReadQuery(conversationId: string, userId: string): Promise<void> {
  const supabase = createClient();
  await supabase.rpc("mark_conversation_read", {
    p_user_id: userId,
    p_conversation_id: conversationId,
  });
}

export async function getUnreadMessageCount(userId: string): Promise<number> {
  const supabase = createClient();
  const { count } = await supabase
    .from("notifications").select("id", { count: "exact", head: true })
    .eq("type", "direct_message").eq("recipient_id", userId).is("read_at", null);
  return count ?? 0;
}

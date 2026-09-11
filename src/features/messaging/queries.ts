import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getVerifiedProfileIds } from "@/features/affiliations/verified";
import type { Conversation, Message } from "@/lib/types/messages";
import { resolvePresence } from "@/lib/presence";

type ProfileShape = { id: string; display_name: string | null; avatar_url: string | null; headline: string | null; account_status?: string; last_active_at: string | null; presence_enabled: boolean };

export async function getConversations(userId: string): Promise<Conversation[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select(`id, participant_a, participant_b, last_message_at, created_at,
      profile_a:profiles!conversations_participant_a_fkey (id, display_name, avatar_url, headline, account_status, last_active_at, presence_enabled),
      profile_b:profiles!conversations_participant_b_fkey (id, display_name, avatar_url, headline, account_status, last_active_at, presence_enabled)`)
    .or(`participant_a.eq.${userId},participant_b.eq.${userId}`)
    .order("last_message_at", { ascending: false, nullsFirst: false });

  if (error || !data) return [];

  // Hide conversations whose other participant is suspended.
  const visible = data.filter((c) => {
    const isA = c.participant_a === userId;
    const other = (isA ? c.profile_b : c.profile_a) as unknown as ProfileShape;
    return other?.account_status === "active";
  });

  const convIds = visible.map((c) => c.id);
  const lastMessages: Record<string, string> = {};
  const unreadConvIds = new Set<string>();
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
      const msgIds = unreadNotifs.map((n) => n.entity_id).filter((id): id is string => Boolean(id));
      const { data: unreadMsgs } = await supabase
        .from("messages").select("conversation_id")
        .in("id", msgIds);
      if (unreadMsgs) {
        for (const m of unreadMsgs) unreadConvIds.add(m.conversation_id);
      }
    }
  }

  const now = Date.now();
  const otherIds = visible.map((c) =>
    (c.participant_a === userId ? c.profile_b : c.profile_a) as unknown as ProfileShape,
  ).map((p) => p?.id).filter(Boolean) as string[];
  const verified = await getVerifiedProfileIds(otherIds);

  return visible.map((c) => {
    const isA = c.participant_a === userId;
    const meProfile = (isA ? c.profile_a : c.profile_b) as unknown as ProfileShape;
    const otherProfile = isA ? (c.profile_b as unknown as ProfileShape) : (c.profile_a as unknown as ProfileShape);
    return {
      id: c.id,
      participant_a: c.participant_a,
      participant_b: c.participant_b,
      last_message_at: c.last_message_at,
      created_at: c.created_at,
      other: { ...otherProfile, is_verified: verified.has(otherProfile.id) },
      last_message_body: lastMessages[c.id] ?? null,
      has_unread: unreadConvIds.has(c.id),
      other_presence: resolvePresence(meProfile?.presence_enabled ?? true, otherProfile.presence_enabled, otherProfile.last_active_at, now),
    };
  }) as Conversation[];
}

export async function getConversation(id: string, userId: string): Promise<Conversation | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select(`id, participant_a, participant_b, last_message_at, created_at,
      profile_a:profiles!conversations_participant_a_fkey (id, display_name, avatar_url, headline, account_status, last_active_at, presence_enabled),
      profile_b:profiles!conversations_participant_b_fkey (id, display_name, avatar_url, headline, account_status, last_active_at, presence_enabled)`)
    .eq("id", id).single();
  if (error || !data) return null;
  const isA = data.participant_a === userId;
  const meProfile = (isA ? data.profile_a : data.profile_b) as unknown as ProfileShape;
  const otherProfile = isA ? (data.profile_b as unknown as ProfileShape) : (data.profile_a as unknown as ProfileShape);
  // A suspended participant's thread is not viewable by the other party.
  if (otherProfile?.account_status !== "active") return null;
  const verified = await getVerifiedProfileIds([otherProfile.id]);
  return { id: data.id, participant_a: data.participant_a, participant_b: data.participant_b, last_message_at: data.last_message_at, created_at: data.created_at, other: { ...otherProfile, is_verified: verified.has(otherProfile.id) }, last_message_body: null, has_unread: false, other_presence: resolvePresence(meProfile?.presence_enabled ?? true, otherProfile.presence_enabled, otherProfile.last_active_at) };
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

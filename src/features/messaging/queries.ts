import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Conversation, Message } from "@/lib/types/messages";

export async function getConversations(): Promise<Conversation[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("conversations")
    .select(`
      id, participant_a, participant_b, last_message_at, created_at,
      profile_a:profiles!conversations_participant_a_fkey (id, display_name, avatar_url, headline),
      profile_b:profiles!conversations_participant_b_fkey (id, display_name, avatar_url, headline)
    `)
    .order("last_message_at", { ascending: false, nullsFirst: false });

  if (error || !data) return [];

  // Fetch last message per conversation
  const convIds = data.map((c) => c.id);
  let lastMessages: Record<string, string> = {};
  if (convIds.length > 0) {
    const { data: msgs } = await supabase
      .from("messages")
      .select("conversation_id, body, created_at")
      .in("conversation_id", convIds)
      .order("created_at", { ascending: false });
    if (msgs) {
      for (const m of msgs) {
        if (!lastMessages[m.conversation_id]) {
          lastMessages[m.conversation_id] = m.body;
        }
      }
    }
  }

  return data.map((c) => {
    type ProfileShape = { id: string; display_name: string | null; avatar_url: string | null; headline: string | null };
    const isA = c.participant_a === user.id;
    const otherProfile = isA
      ? (c.profile_b as unknown as ProfileShape)
      : (c.profile_a as unknown as ProfileShape);
    return {
      id: c.id,
      participant_a: c.participant_a,
      participant_b: c.participant_b,
      last_message_at: c.last_message_at,
      created_at: c.created_at,
      other: otherProfile,
      last_message_body: lastMessages[c.id] ?? null,
    };
  }) as Conversation[];
}

export async function getConversation(id: string): Promise<Conversation | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("conversations")
    .select(`
      id, participant_a, participant_b, last_message_at, created_at,
      profile_a:profiles!conversations_participant_a_fkey (id, display_name, avatar_url, headline),
      profile_b:profiles!conversations_participant_b_fkey (id, display_name, avatar_url, headline)
    `)
    .eq("id", id)
    .single();

  if (error || !data) return null;

  const isA = data.participant_a === user.id;
  type ProfileShape = { id: string; display_name: string | null; avatar_url: string | null; headline: string | null };
  const otherProfile = isA
    ? (data.profile_b as unknown as ProfileShape)
    : (data.profile_a as unknown as ProfileShape);

  return {
    id: data.id,
    participant_a: data.participant_a,
    participant_b: data.participant_b,
    last_message_at: data.last_message_at,
    created_at: data.created_at,
    other: otherProfile,
    last_message_body: null,
  };
}

export async function getMessages(conversationId: string): Promise<Message[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, conversation_id, sender_id, body, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) return [];
  return data ?? [];
}

export async function getUnreadMessageCount(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("type", "direct_message")
    .is("read_at", null);
  return count ?? 0;
}

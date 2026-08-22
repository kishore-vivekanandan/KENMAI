import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Notification } from "@/lib/types/notifications";

export async function getNotifications(): Promise<Notification[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select(`
      id, recipient_id, actor_id, type, entity_id, entity_type, read_at, created_at,
      actor:profiles!notifications_actor_id_fkey (display_name, avatar_url)
    `)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) return [];
  return (data ?? []) as unknown as Notification[];
}

export async function getUnreadCount(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  return count ?? 0;
}

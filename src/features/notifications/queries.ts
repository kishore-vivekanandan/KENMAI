import "server-only";
import { createClient } from "@/lib/supabase/server";
import { resolvePostId } from "@/lib/notification-target";
import type { Notification, NotificationType } from "@/lib/types/notifications";

// Static (non-post) routes. Post types are resolved per-row (comment ids →
// their post) so we don't build /feed/{commentId} links that 404.
const STATIC_HREF: Partial<Record<NotificationType, string>> = {
  follow: "/connections",
  connection_request: "/connections",
  connection_accepted: "/connections",
  direct_message: "/messages",
};

export async function getNotifications(userId: string): Promise<Notification[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, recipient_id, actor_id, type, entity_id, entity_type, read_at, created_at, actor:profiles!notifications_actor_id_fkey (display_name, avatar_url)")
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) return [];

  const rows = (data ?? []) as unknown as Notification[];
  return Promise.all(
    rows.map(async (n) => {
      const staticHref = STATIC_HREF[n.type];
      if (staticHref) return { ...n, href: staticHref };
      const postId = await resolvePostId(n.entity_id, n.entity_type);
      return { ...n, href: postId ? `/feed/${postId}` : "/feed" };
    }),
  );
}

export async function getUnreadCount(userId: string): Promise<number> {
  const supabase = createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .is("read_at", null)
    .neq("type", "direct_message"); // direct_message shown in messages badge only
  return count ?? 0;
}

/**
 * Marks the user's bell notifications for a specific post read (reaction /
 * comment / mention). Called when the post page opens so the app-icon badge
 * clears after tapping a push notification. A plain query (not a server
 * action) so it can be awaited inside the server component (see React #441).
 */
export async function markPostNotificationsReadQuery(postId: string, userId: string): Promise<void> {
  const supabase = createClient();
  await supabase.rpc("mark_post_notifications_read", {
    p_user_id: userId,
    p_post_id: postId,
  });
}

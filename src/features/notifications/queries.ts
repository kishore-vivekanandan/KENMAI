import "server-only";
import { createClient } from "@/lib/supabase/server";
import { resolvePostId } from "@/lib/notification-target";
import { mutedTypes, type NotificationPrefs } from "@/lib/notification-prefs";
import { resolvePresence } from "@/lib/presence";
import { getViewerPresenceEnabled } from "@/lib/presence-queries";
import { getVerifiedProfileIds } from "@/features/affiliations/verified";
import type { Notification, NotificationType } from "@/lib/types/notifications";

// Static (non-post) routes. Post types are resolved per-row (comment ids →
// their post) so we don't build /feed/{commentId} links that 404.
const STATIC_HREF: Partial<Record<NotificationType, string>> = {
  follow: "/connections",
  connection_request: "/connections",
  connection_accepted: "/connections",
  direct_message: "/messages",
  // A confirmation lands on your own profile, where the affiliation now shows
  // "confirmed by N people".
  affiliation_vouched: "/profile",
};

async function getPrefs(
  supabase: ReturnType<typeof createClient>,
  userId: string,
): Promise<NotificationPrefs | null> {
  const { data } = await supabase
    .from("profiles")
    .select("notify_interactions, notify_kalam, notify_network")
    .eq("id", userId)
    .maybeSingle();
  return (data as NotificationPrefs | null) ?? null;
}

export async function getNotifications(userId: string): Promise<Notification[]> {
  const supabase = createClient();
  const muted = mutedTypes(await getPrefs(supabase, userId));

  let query = supabase
    .from("notifications")
    .select("id, recipient_id, actor_id, type, entity_id, entity_type, read_at, created_at, actor:profiles!notifications_actor_id_fkey (display_name, avatar_url, last_active_at, presence_enabled)")
    .eq("recipient_id", userId);
  if (muted.length > 0) query = query.not("type", "in", `(${muted.join(",")})`);

  const { data, error } = await query.order("created_at", { ascending: false }).limit(30);
  if (error) return [];

  const viewerPresenceEnabled = await getViewerPresenceEnabled(userId);
  const now = Date.now();
  const rows = (data ?? []) as unknown as (Notification & {
    actor: { last_active_at: string | null; presence_enabled: boolean } | null;
  })[];
  const verifiedActors = await getVerifiedProfileIds(
    rows.map((n) => n.actor_id).filter(Boolean) as string[],
  );
  return Promise.all(
    rows.map(async (n) => {
      const actorPresence = n.actor
        ? resolvePresence(viewerPresenceEnabled, n.actor.presence_enabled, n.actor.last_active_at, now)
        : null;
      const actor = n.actor
        ? { ...n.actor, is_verified: !!n.actor_id && verifiedActors.has(n.actor_id) }
        : n.actor;
      // Network-effect notifications route to the joiner's profile (by actor).
      if (n.type === "affiliation_joined") {
        return { ...n, actor, actor_presence: actorPresence, href: n.actor_id ? `/people/${n.actor_id}` : "/discovery" };
      }
      // Moderation notifications deep-link to the appeal form pre-filled with the
      // affected target, so "Tap to appeal" actually reaches it. account_suspended
      // stores entity_type 'user'; the appeal form's type is 'account'.
      if (n.type === "content_removed" || n.type === "account_suspended") {
        const appealType = n.type === "account_suspended" ? "account" : n.entity_type;
        const href = n.entity_id && appealType
          ? `/auth/appeal-request?type=${appealType}&id=${n.entity_id}`
          : "/auth/appeal-request";
        return { ...n, actor, actor_presence: actorPresence, href };
      }
      const staticHref = STATIC_HREF[n.type];
      if (staticHref) return { ...n, actor, actor_presence: actorPresence, href: staticHref };
      const postId = await resolvePostId(n.entity_id, n.entity_type);
      return { ...n, actor, actor_presence: actorPresence, href: postId ? `/feed/${postId}` : "/feed" };
    }),
  );
}

export async function getUnreadCount(userId: string): Promise<number> {
  const supabase = createClient();
  const muted = mutedTypes(await getPrefs(supabase, userId));

  let query = supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .is("read_at", null)
    .neq("type", "direct_message"); // direct_message shown in messages badge only
  if (muted.length > 0) query = query.not("type", "in", `(${muted.join(",")})`);

  const { count } = await query;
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

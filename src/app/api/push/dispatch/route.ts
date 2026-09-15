import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendPushToUser } from "@/lib/push";
import { resolvePostId } from "@/lib/notification-target";
import { isTypeAllowed, type NotificationPrefs } from "@/lib/notification-prefs";
import type { NotificationType } from "@/lib/types/notifications";

export const dynamic = "force-dynamic";

/**
 * Sends a Web Push for a freshly-created notification. Called by the Postgres
 * `notifications_dispatch_push` trigger via pg_net — NOT by the browser and NOT
 * by a user session. Authenticated with a shared secret so only the database
 * (which holds the secret) can invoke it.
 *
 * It reads the notification row that already exists, so recipient logic is never
 * duplicated: whatever created the notification (six DB triggers or the
 * post_mention server action) has already set recipient_id correctly.
 */

// Notification-type → the human sentence. Mirrors NOTIF_LABELS in
// notification-item.tsx. Used as the push TITLE (the prominent line); iOS shows
// the app name ("Kaenmai") in the header already, so we don't repeat it there.
const MESSAGE: Record<NotificationType, (actor: string) => string> = {
  follow:              (a) => `${a} started following you`,
  connection_request:  (a) => `${a} sent you a connection request`,
  connection_accepted: (a) => `${a} accepted your connection request`,
  post_reaction:       (a) => `${a} reacted to your post`,
  post_comment:        (a) => `${a} commented on your post`,
  direct_message:      (a) => `${a} sent you a message`,
  post_mention:        (a) => `${a} mentioned you in a post`,
  kalam_match:         (a) => `${a} posted something you can help with`,
  affiliation_joined:  (a) => `${a}, who you share an affiliation with, just joined Kaenmai`,
  affiliation_vouched: (a) => `${a} confirmed a shared affiliation with you`,
  // Moderation notices are system-issued; the actor is the admin, so the message
  // is impersonal rather than "{admin} removed your post".
  content_removed:     ()  => "Your content was removed — tap to appeal",
  account_suspended:   ()  => "Your account was suspended — tap to appeal",
};

// Notification-type → in-app URL. Mirrors NOTIF_HREF in notification-item.tsx.
// For post types, `postId` is the already-resolved post id (comments store a
// comment id in entity_id, so it must be resolved to the post first).
// affiliation_joined routes to the joiner's profile (by actorId).
// direct_message routes to /messages (entity_id is a message id, not a
// conversation id — the existing UI routes to the list, so we match it).
function hrefFor(type: NotificationType, postId: string | null, actorId: string | null): string {
  switch (type) {
    case "post_reaction":
    case "post_comment":
    case "post_mention":
    case "kalam_match":
      return postId ? `/feed/${postId}` : "/feed";
    case "affiliation_joined":
      return actorId ? `/people/${actorId}` : "/discovery";
    case "affiliation_vouched":
      return "/profile";
    case "direct_message":
      return "/messages";
    case "follow":
    case "connection_request":
    case "connection_accepted":
      return "/connections";
    case "content_removed":
      return postId ? `/auth/appeal-request?id=${postId}` : "/auth/appeal-request";
    case "account_suspended":
      return "/auth/appeal-request?type=account";
  }
}

export async function POST(request: NextRequest) {
  const secret = process.env.PUSH_DISPATCH_SECRET;
  if (!secret || request.headers.get("x-push-dispatch-secret") !== secret) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let payload: { notification_id?: string };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const notificationId = payload?.notification_id;
  if (!notificationId) {
    return NextResponse.json({ error: "Missing notification_id" }, { status: 400 });
  }

  const supabase = createClient();
  const { data: notif } = await supabase
    .from("notifications")
    .select("id, recipient_id, actor_id, type, entity_id, entity_type, actor:profiles!notifications_actor_id_fkey (display_name)")
    .eq("id", notificationId)
    .single();

  if (!notif) {
    return NextResponse.json({ error: "Notification not found" }, { status: 404 });
  }

  const type = notif.type as NotificationType;

  // Respect the recipient's notification preferences (gate at delivery).
  const { data: prefs } = await supabase
    .from("profiles")
    .select("notify_interactions, notify_kalam, notify_network")
    .eq("id", notif.recipient_id)
    .maybeSingle();
  if (!isTypeAllowed(type, prefs as NotificationPrefs | null)) {
    return NextResponse.json({ ok: true, skipped: "muted" });
  }

  const actor =
    (notif.actor as unknown as { display_name: string | null } | null)?.display_name ??
    "Someone";

  // Resolve comment ids to their post before building the /feed/{postId} link.
  const postId = await resolvePostId(notif.entity_id, notif.entity_type);

  // Unread count for the app-icon badge (Layer 3). Excludes direct_message so
  // it matches the bell count; harmless if the client ignores it.
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", notif.recipient_id)
    .is("read_at", null);

  await sendPushToUser(notif.recipient_id, {
    // The action is the title (prominent line); iOS renders the app name
    // "Kaenmai" in the header, so repeating it as the title double-printed it.
    title: MESSAGE[type]?.(actor) ?? `${actor} interacted with you`,
    body: "",
    url: hrefFor(type, postId, notif.actor_id as string | null),
    badge: count ?? undefined,
  });

  return NextResponse.json({ ok: true });
}

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolvePresence } from "@/lib/presence";
import { getViewerPresenceEnabled } from "@/lib/presence-queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json([], { status: 401 });

  const supabase = createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, recipient_id, actor_id, type, entity_id, entity_type, read_at, created_at, actor:profiles!notifications_actor_id_fkey (display_name, avatar_url, last_active_at, presence_enabled)")
    .eq("recipient_id", session.user.id)
    .neq("type", "direct_message")
    .order("created_at", { ascending: false })
    .limit(30);

  const viewerPresenceEnabled = await getViewerPresenceEnabled(session.user.id);
  const now = Date.now();
  const rows = (data ?? []) as unknown as Array<{
    type: string;
    entity_id: string | null;
    entity_type: string | null;
    actor: { last_active_at: string | null; presence_enabled: boolean } | null;
  } & Record<string, unknown>>;
  // Attach the actor's presence, resolved for this recipient (reciprocal rule),
  // so the polled bell panel matches the server-rendered one. Moderation notices
  // also need a server-resolved appeal href: the client fallback builder can't
  // see entity_type, so content_removed would lose its type param.
  const withPresence = rows.map((n) => ({
    ...n,
    actor_presence: n.actor
      ? resolvePresence(viewerPresenceEnabled, n.actor.presence_enabled, n.actor.last_active_at, now)
      : null,
    ...appealHref(n.type, n.entity_type, n.entity_id),
  }));

  return NextResponse.json(withPresence);
}

/**
 * Appeal deep-link for moderation notifications, so "Tap to appeal" reaches the
 * pre-filled form on the polled bell panel too. Returns {} for other types (they
 * fall back to the client per-type href builder). account_suspended stores
 * entity_type 'user'; the appeal form's type is 'account'.
 */
function appealHref(type: string, entityType: string | null, entityId: string | null): { href?: string } {
  if (type !== "content_removed" && type !== "account_suspended") return {};
  const appealType = type === "account_suspended" ? "account" : entityType;
  return {
    href: entityId && appealType
      ? `/auth/appeal-request?type=${appealType}&id=${entityId}`
      : "/auth/appeal-request",
  };
}

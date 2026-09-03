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
    actor: { last_active_at: string | null; presence_enabled: boolean } | null;
  } & Record<string, unknown>>;
  // Attach the actor's presence, resolved for this recipient (reciprocal rule),
  // so the polled bell panel matches the server-rendered one.
  const withPresence = rows.map((n) => ({
    ...n,
    actor_presence: n.actor
      ? resolvePresence(viewerPresenceEnabled, n.actor.presence_enabled, n.actor.last_active_at, now)
      : null,
  }));

  return NextResponse.json(withPresence);
}

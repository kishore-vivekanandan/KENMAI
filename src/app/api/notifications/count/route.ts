import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mutedTypes, isTypeAllowed, type NotificationPrefs } from "@/lib/notification-prefs";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ unread: 0, messages: 0 }, { status: 401 });
  }

  const supabase = createClient();
  const userId = session.user.id;

  const { data: prefsData } = await supabase
    .from("profiles")
    .select("notify_interactions, notify_kalam, notify_network")
    .eq("id", userId)
    .maybeSingle();
  const prefs = prefsData as NotificationPrefs | null;
  const muted = mutedTypes(prefs);

  // Bell: all unread notifications EXCEPT direct_message, minus muted categories.
  let bellQuery = supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .is("read_at", null)
    .neq("type", "direct_message");
  if (muted.length > 0) bellQuery = bellQuery.not("type", "in", `(${muted.join(",")})`);

  const [{ count: unread }, { count: messages }] = await Promise.all([
    bellQuery,
    // Messages badge: only direct_message notifications. Silenced if the user
    // muted "Direct interactions" (direct_message belongs to that category).
    isTypeAllowed("direct_message", prefs)
      ? supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("recipient_id", userId)
          .eq("type", "direct_message")
          .is("read_at", null)
      : Promise.resolve({ count: 0 }),
    // Presence heartbeat: this 20s poll doubles as the liveness signal. Always
    // write regardless of presence_enabled — the reciprocal rule is applied only
    // at display (src/lib/presence.ts), so re-enabling presence is instant.
    supabase.from("profiles").update({ last_active_at: new Date().toISOString() }).eq("id", userId),
  ]);

  return NextResponse.json({ unread: unread ?? 0, messages: messages ?? 0 });
}

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ unread: 0, messages: 0 }, { status: 401 });
  }

  const supabase = createClient();
  const userId = session.user.id;

  const [{ count: unread }, { count: messages }] = await Promise.all([
    // Bell: all unread notifications EXCEPT direct_message (those show in messages badge)
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", userId)
      .is("read_at", null)
      .neq("type", "direct_message"),
    // Messages badge: only direct_message notifications
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_id", userId)
      .eq("type", "direct_message")
      .is("read_at", null),
  ]);

  return NextResponse.json({ unread: unread ?? 0, messages: messages ?? 0 });
}

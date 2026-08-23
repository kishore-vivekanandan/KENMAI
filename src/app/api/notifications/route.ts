import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json([], { status: 401 });

  const supabase = createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, recipient_id, actor_id, type, entity_id, entity_type, read_at, created_at, actor:profiles!notifications_actor_id_fkey (display_name, avatar_url)")
    .eq("recipient_id", session.user.id)
    .neq("type", "direct_message")
    .order("created_at", { ascending: false })
    .limit(30);

  return NextResponse.json(data ?? []);
}

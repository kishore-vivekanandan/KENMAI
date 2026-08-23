import { auth } from "@/auth";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json([], { status: 401 });

  const { searchParams } = new URL(request.url);
  const conversationId = searchParams.get("conversation_id");
  const after = searchParams.get("after"); // ISO timestamp — only fetch newer messages

  if (!conversationId) return NextResponse.json([], { status: 400 });

  const supabase = createClient();

  // Verify the user is a participant in this conversation
  const { data: conv } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .or(`participant_a.eq.${session.user.id},participant_b.eq.${session.user.id}`)
    .single();

  if (!conv) return NextResponse.json([], { status: 403 });

  const query = supabase
    .from("messages")
    .select("id, conversation_id, sender_id, body, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (after) query.gt("created_at", after);

  const { data, error } = await query;
  if (error) return NextResponse.json([], { status: 500 });

  return NextResponse.json(data ?? []);
}

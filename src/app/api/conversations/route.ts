import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { getConversations } from "@/features/messaging/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json([], { status: 401 });
  const conversations = await getConversations(session.user.id);
  return NextResponse.json(conversations);
}

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json([], { status: 401 });

  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const userId = session.user.id;
  const supabase = createClient();

  // Only accepted connections — never all affiliations
  const { data, error } = await supabase
    .from("connection_requests")
    .select(`
      requester_id, addressee_id,
      requester:profiles!connection_requests_requester_id_fkey (id, display_name, avatar_url, account_status),
      addressee:profiles!connection_requests_addressee_id_fkey (id, display_name, avatar_url, account_status)
    `)
    .eq("status", "accepted")
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

  if (error) return NextResponse.json([], { status: 500 });

  type ProfileRow = { id: string; display_name: string | null; avatar_url: string | null; account_status: string };
  const connections = (data ?? [])
    .map((row) => {
      const other: ProfileRow = (row.requester_id === userId
        ? row.addressee
        : row.requester) as unknown as ProfileRow;
      return other;
    })
    // A suspended connection can't be mentioned — mentioning notifies them.
    .filter((other) => other.account_status === "active")
    .map((other) => ({ id: other.id, display_name: other.display_name ?? "", avatar_url: other.avatar_url }));

  const filtered = q.length < 1
    ? connections
    : connections.filter((c) =>
        c.display_name.toLowerCase().includes(q.toLowerCase())
      );

  return NextResponse.json(filtered.slice(0, 8));
}

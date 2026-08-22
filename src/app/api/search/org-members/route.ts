import { NextRequest, NextResponse } from "next/server";
import { searchOrgMembers } from "@/features/search/queries";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const orgId = searchParams.get("org_id") ?? "";
  const offset = parseInt(searchParams.get("offset") ?? "0", 10);
  if (!orgId) return NextResponse.json({ members: [] });
  const members = await searchOrgMembers(orgId, 10, offset);
  return NextResponse.json({ members });
}

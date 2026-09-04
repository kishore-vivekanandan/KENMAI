import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type MemberAffiliation = {
  affiliation_id: string;
  organization_id: string;
  organization_name: string;
  verification_tier: string;
};

type MemberResult = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  affiliations: MemberAffiliation[];
};

/**
 * Admin-only member search for the Verified-roots tool: find any ACTIVE member
 * by name and return their affiliations, so an admin can pick a person then
 * pick one of their real affiliations to vouch — no raw IDs. Unlike
 * /api/mentions (accepted connections) or /api/search (affiliation-gated), this
 * searches all members; hence it is strictly admin-gated.
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.id !== process.env.KAENMAI_ADMIN_PROFILE_ID) {
    return NextResponse.json([], { status: 404 });
  }

  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 1) return NextResponse.json([]);

  const supabase = createClient();
  const { data: members, error } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .eq("account_status", "active")
    .ilike("display_name", `%${q}%`)
    .limit(8);
  if (error) return NextResponse.json([], { status: 500 });

  const ids = (members ?? []).map((m) => m.id as string);
  if (ids.length === 0) return NextResponse.json([]);

  // Their affiliations, one query for the whole result set.
  const { data: affs } = await supabase
    .from("affiliations")
    .select("id, profile_id, organization_id, verification_tier, organizations!affiliations_organization_id_fkey (name)")
    .in("profile_id", ids);

  const byProfile = new Map<string, MemberAffiliation[]>();
  for (const a of affs ?? []) {
    const row = a as Record<string, unknown>;
    const pid = row.profile_id as string;
    const org = row.organizations as { name: string } | null;
    const list = byProfile.get(pid) ?? [];
    list.push({
      affiliation_id: row.id as string,
      organization_id: row.organization_id as string,
      organization_name: org?.name ?? "Unknown",
      verification_tier: (row.verification_tier as string) ?? "T0",
    });
    byProfile.set(pid, list);
  }

  const results: MemberResult[] = (members ?? []).map((m) => ({
    id: m.id as string,
    display_name: (m.display_name as string | null) ?? "(no name)",
    avatar_url: (m.avatar_url as string | null) ?? null,
    affiliations: byProfile.get(m.id as string) ?? [],
  }));

  return NextResponse.json(results);
}

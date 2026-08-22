import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { searchOrganizations } from "@/features/affiliations/queries";
import { ORGANIZATION_KINDS, type OrganizationKind } from "@/lib/types/affiliations";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ organizations: [] }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const kind = searchParams.get("kind") ?? "";
  if (!(ORGANIZATION_KINDS as readonly string[]).includes(kind)) {
    return NextResponse.json({ organizations: [] });
  }
  const organizations = await searchOrganizations(q, kind as OrganizationKind);
  return NextResponse.json({ organizations });
}

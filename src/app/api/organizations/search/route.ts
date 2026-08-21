import { NextResponse, type NextRequest } from "next/server";
import { searchOrganizations } from "@/features/affiliations/queries";
import {
  ORGANIZATION_KINDS,
  type OrganizationKind,
} from "@/lib/types/affiliations";

/**
 * Autocomplete endpoint for the add-affiliation org picker. Returns up to 8
 * organizations of the given kind whose name matches `q`.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const kind = searchParams.get("kind") ?? "";

  if (!(ORGANIZATION_KINDS as readonly string[]).includes(kind)) {
    return NextResponse.json({ organizations: [] });
  }

  const organizations = await searchOrganizations(q, kind as OrganizationKind);
  return NextResponse.json({ organizations });
}

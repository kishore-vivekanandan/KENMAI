import "server-only";

import { createClient } from "@/lib/supabase/server";
import type {
  AffiliationWithOrganization,
  Organization,
  OrganizationKind,
} from "@/lib/types/affiliations";

/**
 * Affiliations for the current user, each joined to its organization, newest
 * first. Returns an empty array when signed out.
 */
export async function getMyAffiliations(): Promise<
  AffiliationWithOrganization[]
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("affiliations")
    .select(
      "id, profile_id, organization_id, role, started_on, ended_on, created_at, organizations (id, name, kind)",
    )
    .eq("profile_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as AffiliationWithOrganization[];
}

/**
 * Organizations whose name matches `query`, filtered by `kind`, for the
 * add-affiliation autocomplete. Case-insensitive prefix/substring match.
 */
export async function searchOrganizations(
  query: string,
  kind: OrganizationKind,
): Promise<Pick<Organization, "id" | "name" | "kind">[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("id, name, kind")
    .eq("kind", kind)
    .ilike("name", `%${trimmed}%`)
    .limit(8);

  if (error) throw error;
  return (data ?? []) as Pick<Organization, "id" | "name" | "kind">[];
}

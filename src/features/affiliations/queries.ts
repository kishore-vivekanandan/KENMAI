import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AffiliationWithOrganization, Organization, OrganizationKind } from "@/lib/types/affiliations";

export async function getMyAffiliations(userId: string): Promise<AffiliationWithOrganization[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("affiliations")
    .select("id, profile_id, organization_id, role, started_on, ended_on, created_at, verification_tier, organizations!affiliations_organization_id_fkey (id, name, kind)")
    .eq("profile_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as AffiliationWithOrganization[];
}

export async function searchOrganizations(query: string, kind: OrganizationKind): Promise<Pick<Organization, "id" | "name" | "kind">[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const supabase = createClient();
  const { data, error } = await supabase
    .from("organizations").select("id, name, kind").eq("kind", kind).ilike("name", `%${trimmed}%`).limit(8);
  if (error) throw error;
  return (data ?? []) as Pick<Organization, "id" | "name" | "kind">[];
}

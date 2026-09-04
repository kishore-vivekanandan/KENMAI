import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AffiliationWithOrganization, Organization, OrganizationKind, VouchableAffiliation } from "@/lib/types/affiliations";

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

/**
 * Counted-vouch count per affiliation id, for the "Confirmed by N people" badge
 * (plan section 4.4). Only `counts=true` (anchored) vouches — the same set that
 * drives promotion — so the badge number matches what earned the tier. Returns
 * a map; missing ids mean zero. Fail-soft: returns an empty map on error.
 */
export async function getVouchCounts(affiliationIds: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (affiliationIds.length === 0) return counts;
  const supabase = createClient();
  const { data, error } = await supabase
    .from("vouches")
    .select("subject_affiliation_id")
    .eq("counts", true)
    .in("subject_affiliation_id", affiliationIds);
  if (error) return counts;
  for (const row of data ?? []) {
    const id = (row as Record<string, unknown>).subject_affiliation_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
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

/**
 * The subject's affiliations that the viewer could vouch for: organizations the
 * two share (same-org is enough — no era overlap, plan section 3.2), with the
 * subject's affiliation id (the vouch target), its tier, and whether the viewer
 * has already vouched it. Powers vouch-on-connect and vouch-from-profile.
 *
 * Returns [] when the viewer is the subject, or they share no org. Fail-soft:
 * on any query error returns [] rather than throwing, so a trust hiccup never
 * takes down the connections page or a profile (error-handling rule).
 */
export async function getVouchableAffiliations(
  viewerId: string,
  subjectId: string,
): Promise<VouchableAffiliation[]> {
  if (viewerId === subjectId) return [];
  const supabase = createClient();

  const [mineRes, theirsRes] = await Promise.all([
    supabase.from("affiliations").select("organization_id").eq("profile_id", viewerId),
    supabase
      .from("affiliations")
      .select("id, organization_id, verification_tier, organizations!affiliations_organization_id_fkey (name)")
      .eq("profile_id", subjectId),
  ]);
  if (mineRes.error || theirsRes.error) return [];

  const myOrgIds = new Set((mineRes.data ?? []).map((r: Record<string, unknown>) => r.organization_id as string));
  const shared = (theirsRes.data ?? []).filter((r: Record<string, unknown>) =>
    myOrgIds.has(r.organization_id as string),
  );
  if (shared.length === 0) return [];

  // Which of these have I already vouched? One query over the shared set.
  const affiliationIds = shared.map((r: Record<string, unknown>) => r.id as string);
  const { data: myVouches } = await supabase
    .from("vouches")
    .select("subject_affiliation_id")
    .eq("voucher_id", viewerId)
    .in("subject_affiliation_id", affiliationIds);
  const vouchedIds = new Set((myVouches ?? []).map((v: Record<string, unknown>) => v.subject_affiliation_id as string));

  return shared.map((r: Record<string, unknown>) => {
    const org = r.organizations as { name: string } | null;
    return {
      affiliation_id: r.id as string,
      organization_id: r.organization_id as string,
      organization_name: org?.name ?? "this organization",
      verification_tier: (r.verification_tier as VouchableAffiliation["verification_tier"]) ?? "T0",
      already_vouched: vouchedIds.has(r.id as string),
    };
  });
}

export const ORGANIZATION_KINDS = [
  "company",
  "university",
  "school",
  "community",
  "sport",
] as const;

export type OrganizationKind = (typeof ORGANIZATION_KINDS)[number];

export type Organization = {
  id: string;
  name: string;
  kind: OrganizationKind;
  slug: string;
};

/** A claim's confidence level. Two tiers by design — see docs/affiliation-trust-plan.md. */
export type VerificationTier = "T0" | "T1";

export type Affiliation = {
  id: string;
  profile_id: string;
  organization_id: string;
  role: string | null;
  started_on: string | null; // ISO date, null = unknown
  ended_on: string | null; // ISO date, null = current
  created_at: string;
  verification_tier: VerificationTier; // T0 self-claimed (default) / T1 community-verified
};

/** An affiliation joined to its organization, as shown in the list. */
export type AffiliationWithOrganization = Affiliation & {
  organizations: Pick<Organization, "id" | "name" | "kind"> | null;
};

/**
 * A subject's affiliation the viewer shares the org for and could vouch. Powers
 * the vouch-on-connect checkbox and the vouch-from-profile affordance.
 */
export type VouchableAffiliation = {
  affiliation_id: string; // the subject's affiliation — the vouch target
  organization_id: string;
  organization_name: string;
  verification_tier: VerificationTier;
  already_vouched: boolean; // has the viewer already vouched this one?
};

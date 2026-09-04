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

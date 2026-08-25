"use client";

import { AffiliationList } from "./affiliation-list";
import { AddAffiliation } from "./add-affiliation";
import type { AffiliationWithOrganization } from "@/lib/types/affiliations";

export function AffiliationsSection({
  affiliations,
}: {
  affiliations: AffiliationWithOrganization[];
}) {
  return (
    <>
      <AffiliationList affiliations={affiliations} />
      <div style={{ marginTop: affiliations.length > 0 ? "1.5rem" : "0.75rem" }}>
        <p style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--text-secondary)", marginBottom: "0.75rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Add affiliation
        </p>
        <AddAffiliation />
      </div>
    </>
  );
}

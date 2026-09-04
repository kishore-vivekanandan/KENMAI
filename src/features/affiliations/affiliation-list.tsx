"use client";

import { useState, useTransition } from "react";
import { removeAffiliation } from "./actions";
import { TrustBadge } from "./trust-badge";
import type {
  AffiliationWithOrganization,
  OrganizationKind,
} from "@/lib/types/affiliations";

const KIND_ICON: Record<OrganizationKind, string> = {
  company: "🏢",
  university: "🎓",
  school: "🏫",
  community: "🌐",
  sport: "🏅",
};

function formatRange(startedOn: string | null, endedOn: string | null): string {
  const year = (d: string | null) => (d ? d.slice(0, 4) : null);
  const start = year(startedOn);
  const end = endedOn ? year(endedOn) : "Present";
  if (!start && endedOn === null) return "Present";
  if (!start) return end ?? "";
  return `${start} – ${end}`;
}

export function AffiliationList({
  affiliations,
}: {
  affiliations: AffiliationWithOrganization[];
}) {
  if (affiliations.length === 0) {
    return (
      <p style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
        No affiliations yet.
      </p>
    );
  }

  return (
    <ul style={{ display: "flex", flexDirection: "column", listStyle: "none", padding: 0, margin: 0 }}>
      {affiliations.map((a, i) => (
        <AffiliationRow
          key={a.id}
          affiliation={a}
          isLast={i === affiliations.length - 1}
        />
      ))}
    </ul>
  );
}

function AffiliationRow({
  affiliation,
  isLast,
}: {
  affiliation: AffiliationWithOrganization;
  isLast: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const org = affiliation.organizations;
  const icon = org ? KIND_ICON[org.kind] : "•";
  const range = formatRange(affiliation.started_on, affiliation.ended_on);
  const isCurrent = affiliation.ended_on === null;

  function handleRemove() {
    setError(null);
    startTransition(async () => {
      const result = await removeAffiliation(affiliation.id);
      if (result.error) setError(result.error);
    });
  }

  return (
    <li style={{
      display: "flex", alignItems: "center", gap: "0.75rem",
      padding: "0.85rem 0",
      borderBottom: isLast ? "none" : "1px solid var(--card-border)",
    }}>
      <span style={{ fontSize: "1.2rem", flexShrink: 0 }} aria-hidden>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.9rem" }}>
          {org?.name ?? "Unknown organization"}
        </span>
        <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: "0.1rem 0 0" }}>
          {[affiliation.role, range].filter(Boolean).join(" · ")}
          {isCurrent && (
            <span style={{
              marginLeft: "0.4rem", padding: "0.1rem 0.45rem",
              borderRadius: "999px", background: "var(--teal-dim)",
              color: "var(--teal)", fontSize: "0.68rem", fontWeight: 600,
            }}>
              Current
            </span>
          )}
        </p>
        <TrustBadge tier={affiliation.verification_tier} vouchCount={0} />
        {error && (
          <span role="alert" style={{ fontSize: "0.75rem", color: "#dc2626" }}>{error}</span>
        )}
      </div>
      <button
        onClick={handleRemove}
        disabled={isPending}
        aria-label={`Remove ${org?.name ?? "affiliation"}`}
        className="k-btn-ghost"
        style={{ flexShrink: 0 }}
      >
        {isPending ? "…" : "Remove"}
      </button>
    </li>
  );
}

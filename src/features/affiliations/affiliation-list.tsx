"use client";

import { useState, useTransition } from "react";
import { removeAffiliation } from "./actions";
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

/** Formats a start/end date pair as "2017 – 2021" or "2019 – Present". */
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
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        No affiliations yet. Add your first below.
      </p>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-black/[.06] dark:divide-white/[.08]">
      {affiliations.map((a) => (
        <AffiliationRow key={a.id} affiliation={a} />
      ))}
    </ul>
  );
}

function AffiliationRow({
  affiliation,
}: {
  affiliation: AffiliationWithOrganization;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const org = affiliation.organizations;
  const icon = org ? KIND_ICON[org.kind] : "•";

  function handleRemove() {
    setError(null);
    startTransition(async () => {
      const result = await removeAffiliation(affiliation.id);
      if (result.error) setError(result.error);
    });
  }

  return (
    <li className="flex items-center gap-3 py-3">
      <span aria-hidden className="text-lg">
        {icon}
      </span>
      <div className="flex flex-1 flex-col">
        <span className="font-medium">{org?.name ?? "Unknown organization"}</span>
        <span className="text-sm text-zinc-500 dark:text-zinc-400">
          {[affiliation.role, formatRange(affiliation.started_on, affiliation.ended_on)]
            .filter(Boolean)
            .join(" · ")}
        </span>
        {error && (
          <span role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </span>
        )}
      </div>
      <button
        onClick={handleRemove}
        disabled={isPending}
        aria-label={`Remove ${org?.name ?? "affiliation"}`}
        className="rounded-full px-3 py-1 text-sm text-zinc-500 transition-colors hover:bg-black/[.05] hover:text-red-600 disabled:opacity-50 dark:hover:bg-white/[.08]"
      >
        {isPending ? "…" : "Remove"}
      </button>
    </li>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { ORGANIZATION_KINDS } from "@/lib/types/affiliations";
import { PEOPLE_SORT_OPTIONS } from "@/lib/types/search";
import type { PeopleSortOption } from "@/lib/types/search";
import type { OrganizationKind } from "@/lib/types/affiliations";

const SORT_LABELS: Record<PeopleSortOption, string> = {
  shared: "Most shared",
  recent: "Most recent",
  alpha: "Alphabetical",
};

const KIND_LABELS: Record<OrganizationKind, string> = {
  company: "Company", university: "University", school: "School",
  community: "Community", sport: "Sport",
};

export function PeopleFilterBar({
  query,
  sort,
  orgType,
  orgName,
}: {
  query: string;
  sort: PeopleSortOption;
  orgType: OrganizationKind | null;
  orgName: string | null;
}) {
  const router = useRouter();

  function push(updates: Record<string, string | null>) {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    const newSort = updates.sort ?? sort;
    const newType = updates.type !== undefined ? updates.type : orgType;
    const newOrg = updates.org !== undefined ? updates.org : orgName;
    params.set("sort", newSort ?? "shared");
    if (newType) params.set("type", newType);
    if (newOrg) params.set("org", newOrg);
    router.push(`/search?${params.toString()}`);
  }

  return (
    <div className="k-filter-bar">
      {/* Sort */}
      <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
        <span className="k-label" style={{ textTransform: "none", letterSpacing: 0 }}>Sort</span>
        <select
          value={sort}
          onChange={(e) => push({ sort: e.target.value })}
          className="k-input"
          style={{ width: "auto", minWidth: 130, height: 34, padding: "0 0.65rem", fontSize: "0.82rem" }}
        >
          {PEOPLE_SORT_OPTIONS.map((s) => (
            <option key={s} value={s}>{SORT_LABELS[s]}</option>
          ))}
        </select>
      </label>

      {/* Org type */}
      <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
        <span className="k-label" style={{ textTransform: "none", letterSpacing: 0 }}>Type</span>
        <select
          value={orgType ?? ""}
          onChange={(e) => push({ type: e.target.value || null })}
          className="k-input"
          style={{ width: "auto", minWidth: 130, height: 34, padding: "0 0.65rem", fontSize: "0.82rem" }}
        >
          <option value="">All types</option>
          {ORGANIZATION_KINDS.map((k) => (
            <option key={k} value={k}>{KIND_LABELS[k]}</option>
          ))}
        </select>
      </label>

      {/* Org name */}
      <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
        <span className="k-label" style={{ textTransform: "none", letterSpacing: 0 }}>Organization</span>
        <input
          type="text"
          defaultValue={orgName ?? ""}
          placeholder="e.g. SAP"
          className="k-input"
          style={{ width: "auto", minWidth: 140, height: 34, padding: "0 0.65rem", fontSize: "0.82rem" }}
          onBlur={(e) => push({ org: e.target.value || null })}
          onKeyDown={(e) => {
            if (e.key === "Enter") push({ org: (e.target as HTMLInputElement).value || null });
          }}
        />
      </label>
    </div>
  );
}

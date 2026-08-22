"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { SearchOrgResult, SearchOrgMember } from "@/lib/types/search";

type OrgState = { members: SearchOrgMember[]; offset: number; loading: boolean; open: boolean };

const KIND_LABEL: Record<string, string> = {
  company: "Company", university: "University", school: "School",
  community: "Community", sport: "Sport",
};

export function OrgResults({ orgs }: { orgs: SearchOrgResult[] }) {
  const [state, setState] = useState<Record<string, OrgState>>({});

  if (orgs.length === 0) {
    return <p className="k-search-empty-section">No organizations found matching your search.</p>;
  }

  async function toggleMembers(orgId: string) {
    const current = state[orgId];
    if (current?.open) {
      setState((s) => ({ ...s, [orgId]: { ...s[orgId], open: false } }));
      return;
    }
    if (current?.members.length > 0) {
      setState((s) => ({ ...s, [orgId]: { ...s[orgId], open: true } }));
      return;
    }
    setState((s) => ({ ...s, [orgId]: { members: [], offset: 0, loading: true, open: true } }));
    const res = await fetch(`/api/search/org-members?org_id=${orgId}&offset=0`);
    const data = await res.json();
    setState((s) => ({ ...s, [orgId]: { members: data.members ?? [], offset: 0, loading: false, open: true } }));
  }

  async function loadMore(orgId: string) {
    const current = state[orgId];
    if (!current) return;
    const newOffset = current.offset + 10;
    setState((s) => ({ ...s, [orgId]: { ...s[orgId], loading: true } }));
    const res = await fetch(`/api/search/org-members?org_id=${orgId}&offset=${newOffset}`);
    const data = await res.json();
    setState((s) => ({
      ...s,
      [orgId]: {
        ...s[orgId],
        members: [...s[orgId].members, ...(data.members ?? [])],
        offset: newOffset,
        loading: false,
      },
    }));
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      {orgs.map((org) => {
        const s = state[org.organization_id];
        return (
          <div key={org.organization_id} className="k-card">
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: s?.open ? "1rem" : 0 }}>
              <div style={{ flex: 1 }}>
                <span style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--text-primary)" }}>
                  {org.organization_name}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.25rem" }}>
                  <span className="k-chip">{KIND_LABEL[org.organization_kind] ?? org.organization_kind}</span>
                  <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    {org.member_count} peer{org.member_count !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleMembers(org.organization_id)}
                className="k-btn-outline"
                style={{ height: "34px", fontSize: "0.78rem", flexShrink: 0 }}
              >
                {s?.open ? "Hide" : "Show members"}
              </button>
            </div>

            {s?.open && (
              <div style={{ borderTop: "1px solid var(--card-border)", paddingTop: "0.85rem" }}>
                {s.loading && s.members.length === 0 ? (
                  <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Loading…</p>
                ) : s.members.length === 0 ? (
                  <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>No peers found in this org.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                    {s.members.map((m) => {
                      const mName = m.display_name ?? "Someone";
                      return (
                        <Link
                          key={m.profile_id}
                          href={`/people/${m.profile_id}`}
                          style={{ display: "flex", alignItems: "center", gap: "0.65rem", textDecoration: "none" }}
                        >
                          {m.avatar_url ? (
                            <Image src={m.avatar_url} alt="" width={34} height={34} style={{ borderRadius: "999px", flexShrink: 0 }} />
                          ) : (
                            <div className="k-avatar-fallback" style={{ width: 34, height: 34, fontSize: "0.8rem", flexShrink: 0 }}>
                              {mName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <span style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--text-primary)" }}>{mName}</span>
                            {m.headline && (
                              <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)", margin: 0 }}>{m.headline}</p>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                    {s.members.length > 0 && s.members.length % 10 === 0 && (
                      <button
                        type="button"
                        onClick={() => loadMore(org.organization_id)}
                        disabled={s.loading}
                        className="k-btn-ghost"
                        style={{ alignSelf: "flex-start", marginTop: "0.25rem" }}
                      >
                        {s.loading ? "Loading…" : "Load more"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

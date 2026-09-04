"use client";

import { useState, useRef, useTransition } from "react";
import { seedVerifiedRoot } from "@/features/admin/affiliation-trust-actions";

type MemberAffiliation = {
  affiliation_id: string;
  organization_id: string;
  organization_name: string;
  verification_tier: string;
};
type Member = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  affiliations: MemberAffiliation[];
};

/**
 * Admin Verified-roots picker: type `@` to find any member, select them, then
 * vouch one of their real affiliations — no raw IDs. "Vouch" grants the member
 * a confirmed (T1) affiliation and can_vouch, seeding the web-of-trust.
 */
export function VerifiedRootPicker() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Member[]>([]);
  const [selected, setSelected] = useState<Member | null>(null);
  const [vouchedOrgs, setVouchedOrgs] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  function onQueryChange(value: string) {
    setQuery(value);
    setSelected(null);
    // Allow a leading '@' as a natural "mention" affordance; search the rest.
    const term = value.replace(/^@/, "").trim();
    if (debounce.current) clearTimeout(debounce.current);
    if (term.length < 1) {
      setResults([]);
      return;
    }
    debounce.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/members?q=${encodeURIComponent(term)}`);
        setResults(res.ok ? await res.json() : []);
      } catch {
        setResults([]);
      }
    }, 200);
  }

  function selectMember(m: Member) {
    setSelected(m);
    setResults([]);
    setQuery(m.display_name);
    setVouchedOrgs(new Set());
    setError(null);
  }

  function vouch(orgId: string) {
    if (!selected) return;
    setError(null);
    startTransition(async () => {
      const result = await seedVerifiedRoot(selected.id, orgId);
      if (result.error) setError(result.error);
      else setVouchedOrgs((s) => new Set(s).add(orgId));
    });
  }

  return (
    <div style={{ maxWidth: 560, position: "relative" }}>
      <input
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="Type @ to find a member by name"
        className="k-input"
        style={{ width: "100%" }}
      />

      {results.length > 0 && (
        <div className="k-card" style={{ position: "absolute", zIndex: 20, width: "100%", marginTop: "0.25rem", padding: "0.25rem", maxHeight: 260, overflowY: "auto" }}>
          {results.map((m) => (
            <button
              key={m.id}
              onClick={() => selectMember(m)}
              className="k-btn-ghost"
              style={{ display: "block", width: "100%", textAlign: "left", padding: "0.5rem 0.6rem" }}
            >
              {m.display_name}
              <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginLeft: "0.4rem" }}>
                {m.affiliations.length} affiliation{m.affiliations.length === 1 ? "" : "s"}
              </span>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div style={{ marginTop: "0.85rem" }}>
          <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>
            <strong>{selected.display_name}</strong>&rsquo;s affiliations — vouch one to make it confirmed (T1):
          </p>
          {selected.affiliations.length === 0 ? (
            <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>This member has no affiliations to vouch.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              {selected.affiliations.map((a) => {
                const done = vouchedOrgs.has(a.organization_id) || a.verification_tier === "T1";
                return (
                  <div key={a.affiliation_id} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ flex: 1, fontSize: "0.85rem", color: "var(--text-primary)" }}>{a.organization_name}</span>
                    {done ? (
                      <span style={{ fontSize: "0.75rem", color: "var(--teal)", fontWeight: 600 }}>✓ Confirmed</span>
                    ) : (
                      <button onClick={() => vouch(a.organization_id)} disabled={isPending} className="k-btn-primary" style={{ height: "30px", fontSize: "0.78rem", padding: "0 0.8rem" }}>
                        Vouch
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {error && <p role="alert" style={{ fontSize: "0.78rem", color: "#dc2626", marginTop: "0.5rem" }}>{error}</p>}
        </div>
      )}
    </div>
  );
}

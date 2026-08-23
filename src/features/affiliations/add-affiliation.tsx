"use client";

import { useActionState, useEffect, useState } from "react";
import { addAffiliation, type ActionResult } from "./actions";
import {
  ORGANIZATION_KINDS,
  type OrganizationKind,
} from "@/lib/types/affiliations";

type Suggestion = { id: string; name: string; kind: OrganizationKind };

const KIND_LABEL: Record<OrganizationKind, string> = {
  company: "Company",
  university: "University",
  school: "School",
  community: "Community",
  sport: "Sport",
};

const ROLE_FIELD: Record<OrganizationKind, { label: string; placeholder: string }> = {
  company:    { label: "Role",   placeholder: "e.g. Software Engineer" },
  university: { label: "Degree", placeholder: "e.g. M.Sc. Computer Science" },
  school:     { label: "Major",  placeholder: "e.g. Science stream" },
  community:  { label: "Role",   placeholder: "e.g. Organizer" },
  sport:      { label: "Club",   placeholder: "e.g. City Football Club" },
};

const initialState: ActionResult | undefined = undefined;

export function AddAffiliation() {
  const [state, formAction, isPending] = useActionState(addAffiliation, initialState);
  const [successKey, setSuccessKey] = useState(0);
  useEffect(() => {
    if (state?.error === null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSuccessKey((k) => k + 1);
    }
  }, [state]);

  return (
    <AddAffiliationFields
      key={successKey}
      formAction={formAction}
      isPending={isPending}
      error={state?.error ?? null}
    />
  );
}

function AddAffiliationFields({
  formAction,
  isPending,
  error,
}: {
  formAction: (formData: FormData) => void;
  isPending: boolean;
  error: string | null;
}) {
  const [kind, setKind] = useState<OrganizationKind>("company");
  const [orgName, setOrgName] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isCurrent, setIsCurrent] = useState(false);

  useEffect(() => {
    const q = orgName.trim();
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (q.length < 2) { setSuggestions([]); return; }
      try {
        const res = await fetch(
          `/api/organizations/search?q=${encodeURIComponent(q)}&kind=${kind}`,
          { signal: controller.signal },
        );
        const data = await res.json();
        setSuggestions(data.organizations ?? []);
      } catch { /* aborted */ }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [orgName, kind]);

  return (
    <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "1fr 1fr" }} className="k-affil-grid">
        {/* Type */}
        <label className="k-label">
          Type
          <select
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as OrganizationKind)}
            className="k-input"
            style={{ marginTop: "0.35rem", textTransform: "none", letterSpacing: "normal", fontWeight: 400 }}
          >
            {ORGANIZATION_KINDS.map((k) => (
              <option key={k} value={k}>{KIND_LABEL[k]}</option>
            ))}
          </select>
        </label>

        {/* Organization with autocomplete */}
        <label className="k-label" style={{ position: "relative" }}>
          Organization
          <input
            name="org_name"
            value={orgName}
            onChange={(e) => { setOrgName(e.target.value); setShowSuggestions(true); }}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
            placeholder="e.g. SAP"
            autoComplete="off"
            className="k-input"
            style={{ marginTop: "0.35rem", textTransform: "none", letterSpacing: "normal", fontWeight: 400 }}
          />
          {showSuggestions && suggestions.length > 0 && (
            <ul style={{
              position: "absolute", top: "100%", left: 0, right: 0,
              zIndex: 20, marginTop: "0.25rem",
              background: "#fff", border: "1.5px solid rgba(0,0,0,0.10)",
              borderRadius: "10px", boxShadow: "0 8px 24px rgba(0,0,0,0.10)",
              listStyle: "none", padding: "0.25rem", overflow: "hidden",
            }}>
              {suggestions.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setOrgName(s.name);
                      setShowSuggestions(false);
                    }}
                    style={{
                      display: "flex", width: "100%", alignItems: "center",
                      padding: "0.5rem 0.75rem", textAlign: "left",
                      fontSize: "0.875rem", borderRadius: "7px",
                      background: "none", border: "none", cursor: "pointer",
                      color: "var(--text-primary)", fontFamily: "inherit",
                      transition: "background 0.1s",
                    }}
                    onMouseOver={(e) => (e.currentTarget.style.background = "var(--surface)")}
                    onMouseOut={(e) => (e.currentTarget.style.background = "none")}
                  >
                    {s.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </label>
      </div>

      {/* Role / Degree */}
      <label className="k-label">
        <span style={{ display: "flex", alignItems: "baseline", gap: "0.3rem" }}>
          {ROLE_FIELD[kind].label}
          <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: "normal", color: "var(--text-muted)", fontSize: "0.75rem" }}>(optional)</span>
        </span>
        <input
          name="role"
          placeholder={ROLE_FIELD[kind].placeholder}
          className="k-input"
          style={{ marginTop: "0.35rem", textTransform: "none", letterSpacing: "normal", fontWeight: 400 }}
        />
      </label>

      {/* Date range */}
      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "1fr 1fr" }} className="k-affil-dates">
        <label className="k-label">
          <span style={{ display: "flex", alignItems: "baseline", gap: "0.3rem" }}>
            From
            <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: "normal", color: "var(--text-muted)", fontSize: "0.75rem" }}>(optional)</span>
          </span>
          <input type="month" name="started_on" className="k-input" style={{ marginTop: "0.35rem", fontWeight: 400, textTransform: "none", letterSpacing: "normal" }} />
        </label>
        <label className="k-label">
          <span style={{ display: "flex", alignItems: "baseline", gap: "0.3rem" }}>
            To
            <span style={{ fontWeight: 400, textTransform: "none", letterSpacing: "normal", color: "var(--text-muted)", fontSize: "0.75rem" }}>(optional)</span>
          </span>
          <input
            type="month" name="ended_on"
            disabled={isCurrent}
            className="k-input"
            style={{ marginTop: "0.35rem", fontWeight: 400, textTransform: "none", letterSpacing: "normal", opacity: isCurrent ? 0.45 : 1 }}
          />
        </label>
      </div>

      {/* Currently here checkbox */}
      <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", cursor: "pointer", color: "var(--text-secondary)" }}>
        <input
          type="checkbox"
          name="is_current"
          checked={isCurrent}
          onChange={(e) => setIsCurrent(e.target.checked)}
          style={{ width: "15px", height: "15px", accentColor: "var(--teal)", cursor: "pointer" }}
        />
        I&rsquo;m currently here
      </label>

      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <button
          type="submit"
          disabled={isPending}
          className="k-btn-primary"
          style={{ height: "38px", fontSize: "0.85rem" }}
        >
          {isPending ? "Adding…" : "Add affiliation"}
        </button>
        {error && (
          <span role="alert" style={{ fontSize: "0.82rem", color: "#dc2626" }}>{error}</span>
        )}
      </div>
    </form>
  );
}

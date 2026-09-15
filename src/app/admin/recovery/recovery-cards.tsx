"use client";

import { useEffect, useState } from "react";
import { updateRecoveryStatus, resolveAndMerge, searchProfileByEmailOrName, findAccountByEmail, type ProfileSearchResult } from "./actions";

type RecoveryRequest = {
  id: string;
  full_name: string;
  requested_email: string;
  contact_email: string;
  proof_text: string;
  status: string;
  created_at: string | null;
};

export function RecoveryRequestCard({ request }: { request: RecoveryRequest }) {
  return (
    <div className="k-card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
          <span style={{ fontWeight: 600, fontSize: "1rem" }}>{request.full_name}</span>
          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{request.requested_email}</span>
        </div>
        <span className="k-badge" style={{ fontSize: "0.7rem", padding: "0.15rem 0.5rem", borderRadius: "4px", background: "rgba(255,255,255,0.1)", color: "var(--text-primary)" }}>
          Pending
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", fontSize: "0.85rem" }}>
        <div>
          <span style={{ color: "var(--text-muted)", display: "block", fontSize: "0.75rem" }}>Contact Email</span>
          <span>{request.contact_email}</span>
        </div>
        <div>
          <span style={{ color: "var(--text-muted)", display: "block", fontSize: "0.75rem" }}>Requested At</span>
          <span>{request.created_at ? new Date(request.created_at).toLocaleString() : "N/A"}</span>
        </div>
      </div>

      <div style={{ padding: "0.75rem", background: "rgba(0,0,0,0.2)", borderRadius: "8px", fontSize: "0.85rem", lineHeight: 1.5, borderLeft: "3px solid var(--teal)" }}>
        <span style={{ color: "var(--text-muted)", display: "block", fontSize: "0.75rem", marginBottom: "0.25rem" }}>Proof of Identity</span>
        {request.proof_text}
      </div>

      <RecoveryActions id={request.id} request={request} />
    </div>
  );
}

function RecoveryActions({ id, request }: { id: string, request: RecoveryRequest }) {
  const [isPending, setIsPending] = useState(false);
  const [note, setNote] = useState("");
  const [newAccountSearch, setNewAccountSearch] = useState("");
  const [target, setTarget] = useState<ProfileSearchResult | null>(null);
  const [suggestion, setSuggestion] = useState<ProfileSearchResult | null>(null);
  const [searchError, setSearchError] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [confirmingMerge, setConfirmingMerge] = useState(false);

  // Look up whether the request's contact_email belongs to an existing account,
  // and offer it as a NON-selected suggestion. We deliberately never auto-select
  // it as the merge target: the merge deletes the source account, so pre-arming a
  // destructive default from a user-supplied email would let a request pick its
  // own victim. The admin must click "Use this account" to arm it.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await findAccountByEmail(request.contact_email);
      if (cancelled || "error" in res || !res.result) return;
      setSuggestion(res.result);
    })();
    return () => { cancelled = true; };
  }, [request.contact_email]);

  async function handleSearch() {
    setSearchError("");
    setTarget(null);
    setConfirmingMerge(false);
    setIsSearching(true);
    try {
      const res = await searchProfileByEmailOrName(newAccountSearch);
      if ("error" in res) setSearchError(res.error);
      else setTarget(res.result);
    } finally {
      setIsSearching(false);
    }
  }

  async function handleAction(status: "approved" | "rejected") {
    setIsPending(true);
    try {
      await updateRecoveryStatus(id, status, note);
    } catch (e) {
      console.error(e);
    } finally {
      setIsPending(false);
    }
  }

  async function handleMerge() {
    if (!target) return;
    setConfirmingMerge(false);
    setIsPending(true);
    try {
      const res = await resolveAndMerge(id, request.requested_email, target.id);
      if ("error" in res) alert("Merge failed: " + res.error);
    } catch (e) {
      console.error(e);
      alert("Merge failed: " + (e as Error).message);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginTop: "0.5rem" }}>
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
        <input 
          value={note} 
          onChange={(e) => setNote(e.target.value)} 
          placeholder="Admin notes (optional)" 
          className="k-input" 
          style={{ flex: 1, fontSize: "0.8rem", height: "32px" }}
        />
        <button 
          onClick={() => handleAction("rejected")} 
          disabled={isPending}
          className="k-btn-ghost" 
          style={{ fontSize: "0.75rem", padding: "0.5rem 1rem", height: "32px", color: "#fca5a5" }}
        >
          Reject
        </button>
        <button 
          onClick={() => handleAction("approved")} 
          disabled={isPending}
          className="k-btn-primary" 
          style={{ fontSize: "0.75rem", padding: "0.5rem 1rem", height: "32px" }}
        >
          Approve
        </button>
      </div>

      <div style={{ padding: "0.75rem", background: "rgba(0,0,0,0.1)", borderRadius: "8px", border: "1px dashed var(--text-muted)", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-muted)" }}>Automated Merge (Optional)</span>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <input
            value={newAccountSearch}
            onChange={(e) => setNewAccountSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleSearch(); } }}
            placeholder="Search account to merge into, by email or name…"
            className="k-input"
            style={{ flex: 1, fontSize: "0.8rem", height: "34px" }}
          />
          <button
            type="button"
            onClick={handleSearch}
            disabled={isSearching || !newAccountSearch.trim()}
            className="k-btn-primary"
            style={{ fontSize: "0.75rem", padding: "0 1rem", height: "34px", whiteSpace: "nowrap" }}
          >
            {isSearching ? "Searching…" : "Search"}
          </button>
        </div>
        {searchError && <span style={{ fontSize: "0.7rem", color: "#fca5a5" }}>{searchError}</span>}
        {suggestion && !target && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", fontSize: "0.8rem", padding: "0.5rem 0.6rem", borderRadius: "6px", background: "rgba(255,255,255,0.04)" }}>
            <span style={{ display: "flex", flexDirection: "column", gap: "0.1rem", minWidth: 0 }}>
              <span style={{ color: "var(--text-muted)", fontSize: "0.68rem" }}>
                Suggested from contact email — verify the proof above before using.
              </span>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {suggestion.display_name || "Unnamed account"}{" "}
                <span style={{ color: "var(--text-muted)", fontSize: "0.72rem" }}>({suggestion.email ?? suggestion.id})</span>
              </span>
            </span>
            <button
              type="button"
              onClick={() => setTarget(suggestion)}
              disabled={isPending}
              className="k-btn-ghost"
              style={{ fontSize: "0.72rem", padding: "0 0.7rem", height: "28px", whiteSpace: "nowrap" }}
            >
              Use this account
            </button>
          </div>
        )}
        {target && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", fontSize: "0.8rem" }}>
            <span style={{ display: "flex", flexDirection: "column", gap: "0.1rem", minWidth: 0 }}>
              <span style={{ color: "var(--text-success)", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {target.display_name || "Unnamed account"}
              </span>
              <span style={{ color: "var(--text-muted)", fontSize: "0.72rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {target.email ?? target.id}
              </span>
            </span>
            {!confirmingMerge && (
              <button
                type="button"
                onClick={() => setConfirmingMerge(true)}
                disabled={isPending}
                className="k-btn-primary"
                style={{ fontSize: "0.75rem", padding: "0 0.9rem", height: "30px", whiteSpace: "nowrap" }}
              >
                Merge Accounts
              </button>
            )}
          </div>
        )}
        {target && confirmingMerge && (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem", padding: "0.75rem", borderRadius: "8px", background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.35)" }}>
            <span style={{ fontSize: "0.78rem", lineHeight: 1.5, color: "var(--text-primary)" }}>
              Move <strong>all data</strong> from <strong>{request.requested_email}</strong> into{" "}
              <strong>{target.display_name || target.email || "the selected account"}</strong>
              {target.email ? <> (<span style={{ color: "var(--text-muted)" }}>{target.email}</span>)</> : null}, then permanently
              delete the old account. <strong>This cannot be undone.</strong>
            </span>
            <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setConfirmingMerge(false)}
                disabled={isPending}
                className="k-btn-ghost"
                style={{ fontSize: "0.75rem", padding: "0 0.9rem", height: "30px" }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleMerge}
                disabled={isPending}
                className="k-btn-primary"
                style={{ fontSize: "0.75rem", padding: "0 0.9rem", height: "30px", whiteSpace: "nowrap", background: "#dc2626" }}
              >
                {isPending ? "Merging…" : "Confirm merge"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

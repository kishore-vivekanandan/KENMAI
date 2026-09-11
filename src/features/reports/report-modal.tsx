"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { submitReport, type ReportTarget, type ReportReason } from "./actions";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "spam",           label: "Spam or unwanted content" },
  { value: "harassment",     label: "Harassment or bullying" },
  { value: "misinformation", label: "Misinformation" },
  { value: "inappropriate",  label: "Inappropriate content" },
  { value: "other",          label: "Other" },
];

export function ReportModal({
  target,
  onClose,
}: {
  target: ReportTarget;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [isPending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    function handler(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  function handleSubmit() {
    if (!reason) return;
    setError(null);
    startTransition(async () => {
      const result = await submitReport(target, reason, details);
      if (result.error === "already_reported") {
        setDone(true); // treat as success — they've already reported it
        return;
      }
      if (result.error) { setError(result.error); return; }
      setDone(true);
    });
  }

  const targetLabel = target.type === "post" ? "post" : target.type === "comment" ? "comment" : "user";

  return (
    <div
      ref={backdropRef}
      onClick={(e) => { if (e.target === backdropRef.current) onClose(); }}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem" }}
    >
      <div style={{ background: "#fff", borderRadius: "14px", padding: "1.5rem", width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", gap: "1rem" }}>
        {done ? (
          <>
            <div style={{ textAlign: "center", padding: "0.5rem 0" }}>
              <p style={{ fontSize: "1rem", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 0.4rem" }}>
                Report submitted
              </p>
              <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.6 }}>
                Thank you — we&apos;ll review this {targetLabel} and take action if it violates our guidelines.
              </p>
            </div>
            <button type="button" onClick={onClose} className="k-btn-primary" style={{ height: "40px" }}>
              Done
            </button>
          </>
        ) : (
          <>
            <div>
              <h2 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 0.2rem" }}>
                Report this {targetLabel}
              </h2>
              <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", margin: 0 }}>
                Select a reason — your report is anonymous.
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              {REASONS.map((r) => (
                <label
                  key={r.value}
                  style={{ display: "flex", alignItems: "center", gap: "0.6rem", padding: "0.55rem 0.75rem", borderRadius: "8px", border: `1.5px solid ${reason === r.value ? "var(--teal)" : "var(--card-border)"}`, background: reason === r.value ? "rgba(13,148,136,0.05)" : "#fff", cursor: "pointer", fontSize: "0.875rem", color: "var(--text-primary)" }}
                >
                  <input
                    type="radio"
                    name="reason"
                    value={r.value}
                    checked={reason === r.value}
                    onChange={() => setReason(r.value)}
                    style={{ accentColor: "var(--teal)" }}
                  />
                  {r.label}
                </label>
              ))}
            </div>

            <label className="k-label">
              Additional details
              <span className="k-label-hint">(optional)</span>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Any context that might help our review…"
                className="k-input"
                style={{ marginTop: "0.35rem", resize: "none", textTransform: "none", letterSpacing: "normal", fontWeight: 400 }}
              />
            </label>

            {error && <p role="alert" style={{ fontSize: "0.82rem", color: "#dc2626", margin: 0 }}>{error}</p>}

            <div style={{ display: "flex", gap: "0.6rem" }}>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={!reason || isPending}
                className="k-btn-primary"
                style={{ flex: 1, height: "40px" }}
              >
                {isPending ? "Submitting…" : "Submit report"}
              </button>
              <button type="button" onClick={onClose} className="k-btn-outline" style={{ height: "40px", padding: "0 1.25rem" }}>
                Cancel
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

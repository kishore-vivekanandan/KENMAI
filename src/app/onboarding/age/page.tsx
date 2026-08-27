"use client";

import { useState, useTransition } from "react";
import { confirmAge } from "@/features/onboarding/actions";

export default function AgeVerificationPage() {
  const [checked, setChecked] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!checked) return;
    setError(null);
    startTransition(async () => {
      const result = await confirmAge();
      if (result.error) setError(result.error);
    });
  }

  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--surface)", padding: "1.5rem" }}>
      <div style={{ background: "#fff", borderRadius: "16px", border: "1px solid var(--card-border)", boxShadow: "0 4px 24px rgba(0,0,0,0.07)", padding: "2.5rem 2rem", maxWidth: 420, width: "100%", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        <div>
          <h1 style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 0.4rem" }}>
            One quick thing
          </h1>
          <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.65 }}>
            Kaenmai is for people aged 18 and over.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <label style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", cursor: "pointer", padding: "0.85rem 0.9rem", borderRadius: "10px", border: `1.5px solid ${checked ? "var(--teal)" : "var(--card-border)"}`, background: checked ? "rgba(13,148,136,0.04)" : "#fff", transition: "border-color 0.15s" }}>
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              style={{ accentColor: "var(--teal)", width: 17, height: 17, marginTop: "0.1rem", flexShrink: 0, cursor: "pointer" }}
            />
            <span style={{ fontSize: "0.875rem", color: "var(--text-primary)", lineHeight: 1.55 }}>
              I confirm that I am <strong>18 years of age or older</strong> and agree to Kaenmai&rsquo;s{" "}
              <a href="/terms" style={{ color: "var(--teal)" }} target="_blank" rel="noopener">Terms of Service</a>.
            </span>
          </label>

          {error && (
            <p role="alert" style={{ fontSize: "0.85rem", color: "#dc2626", margin: 0 }}>{error}</p>
          )}

          <button
            type="submit"
            disabled={!checked || isPending}
            className="k-btn-primary"
            style={{ height: "44px", fontSize: "0.95rem" }}
          >
            {isPending ? "Continuing…" : "Continue to Kaenmai"}
          </button>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { submitAgeVerification } from "@/features/onboarding/actions";

const currentYear = new Date().getFullYear();
const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

export default function AgeVerificationPage() {
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const d = parseInt(day), m = parseInt(month), y = parseInt(year);
    if (!d || !m || !y || y < 1900 || y > currentYear) {
      setError("Please enter a valid date of birth.");
      return;
    }
    startTransition(async () => {
      const result = await submitAgeVerification(y, m, d);
      if (result.error === "under_18") {
        setError("You must be 18 or older to use Kaenmai.");
        return;
      }
      if (result.error) setError(result.error);
    });
  }

  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--surface)", padding: "1.5rem" }}>
      <div style={{ background: "#fff", borderRadius: "16px", border: "1px solid var(--card-border)", boxShadow: "0 4px 24px rgba(0,0,0,0.07)", padding: "2.5rem 2rem", maxWidth: 420, width: "100%", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        <div>
          <h1 style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 0.4rem" }}>
            Confirm your age
          </h1>
          <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.65 }}>
            Kaenmai is for people aged 18 and over. Please enter your date of birth to continue.
            This is stored securely and never shared.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.6fr 1.2fr", gap: "0.65rem" }}>
            <label className="k-label">
              Day
              <input
                type="number" min={1} max={31} placeholder="DD"
                value={day} onChange={(e) => setDay(e.target.value)}
                className="k-input"
                style={{ marginTop: "0.35rem", fontWeight: 400, textTransform: "none", letterSpacing: "normal" }}
                required
              />
            </label>
            <label className="k-label">
              Month
              <select
                value={month} onChange={(e) => setMonth(e.target.value)}
                className="k-input"
                style={{ marginTop: "0.35rem", fontWeight: 400, textTransform: "none", letterSpacing: "normal" }}
                required
              >
                <option value="">Month</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>{m}</option>
                ))}
              </select>
            </label>
            <label className="k-label">
              Year
              <input
                type="number" min={1900} max={currentYear} placeholder="YYYY"
                value={year} onChange={(e) => setYear(e.target.value)}
                className="k-input"
                style={{ marginTop: "0.35rem", fontWeight: 400, textTransform: "none", letterSpacing: "normal" }}
                required
              />
            </label>
          </div>

          {error && (
            <p role="alert" style={{ fontSize: "0.85rem", color: "#dc2626", margin: 0, lineHeight: 1.5 }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending || !day || !month || !year}
            className="k-btn-primary"
            style={{ height: "44px", fontSize: "0.95rem" }}
          >
            {isPending ? "Verifying…" : "Continue"}
          </button>
        </form>

        <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.5 }}>
          By continuing you confirm you are 18 or older and agree to our{" "}
          <a href="/terms" style={{ color: "var(--teal)" }}>Terms of Service</a>.
        </p>
      </div>
    </div>
  );
}

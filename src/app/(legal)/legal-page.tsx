import type { ReactNode } from "react";
import Link from "next/link";

export function LegalPage({
  title,
  lastUpdated,
  children,
}: {
  title: string;
  lastUpdated: string;
  children: ReactNode;
}) {
  return (
    <div style={{ minHeight: "100vh", background: "var(--surface)" }}>
      <header style={{
        background: "var(--navy)", borderBottom: "1px solid var(--navy-border)",
        padding: "0 1.5rem", height: "60px", display: "flex", alignItems: "center",
        justifyContent: "space-between",
      }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: "0.55rem", textDecoration: "none" }}>
          <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden>
            <circle cx="10" cy="14" r="8" fill="none" stroke="#14B8A8" strokeWidth="2" opacity="0.9"/>
            <circle cx="18" cy="14" r="8" fill="none" stroke="#14B8A8" strokeWidth="2" opacity="0.55"/>
            <ellipse cx="14" cy="14" rx="3.2" ry="6.5" fill="#14B8A8" opacity="0.22"/>
          </svg>
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontWeight: 700, color: "#fff", fontSize: "1.05rem", letterSpacing: "-0.02em" }}>
            Kaenmai
          </span>
        </Link>
        <Link href="/login" style={{
          display: "inline-flex", alignItems: "center", height: "34px", padding: "0 1rem",
          borderRadius: "999px", background: "var(--teal)", color: "#fff",
          fontSize: "0.82rem", fontWeight: 600, textDecoration: "none",
        }}>
          Sign in
        </Link>
      </header>

      <div className="k-page">
        <Link href="/" className="k-back" style={{ marginBottom: "1.5rem", display: "inline-flex" }}>
          ← Kaenmai
        </Link>
        <div style={{ marginBottom: "1.75rem" }}>
          <h1 className="k-page-title">{title}</h1>
          <p style={{ marginTop: "0.4rem", fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Last updated: {lastUpdated}
          </p>
        </div>
        <div className="k-card k-prose">
          {children}
        </div>
      </div>
    </div>
  );
}

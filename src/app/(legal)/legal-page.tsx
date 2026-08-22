import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";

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
          <Image src="/logo.png" alt="" width={28} height={28} style={{ filter: "brightness(0) invert(1) sepia(1) saturate(3) hue-rotate(140deg)", opacity: 0.92 }} />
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

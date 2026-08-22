function LogoMark() {
  return (
    <svg width="52" height="52" viewBox="0 0 28 28" fill="none" aria-hidden>
      <circle cx="10" cy="14" r="8" fill="none" stroke="#14B8A8" strokeWidth="2" opacity="0.9"/>
      <circle cx="18" cy="14" r="8" fill="none" stroke="#14B8A8" strokeWidth="2" opacity="0.55"/>
      <ellipse cx="14" cy="14" rx="3.2" ry="6.5" fill="#14B8A8" opacity="0.22"/>
    </svg>
  );
}

export default function Home() {
  return (
    <div className="k-landing">
      <main className="k-landing-hero">
        <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "2.5rem" }}>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1.1rem" }}>
            <LogoMark />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.25rem" }}>
              <h1 style={{
                fontFamily: "'DM Sans', sans-serif",
                fontSize: "clamp(2.6rem, 6vw, 3.6rem)",
                fontWeight: 700,
                color: "#fff",
                letterSpacing: "-0.03em",
                lineHeight: 1.1,
                margin: 0,
              }}>
                Kaenmai
              </h1>
              <span lang="ta" style={{
                fontSize: "0.95rem",
                color: "rgba(255,255,255,0.35)",
                fontWeight: 400,
                letterSpacing: "0.06em",
              }}>
                கேண்மை
              </span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.65rem" }}>
            <p style={{
              fontSize: "clamp(1.05rem, 2.5vw, 1.25rem)",
              fontWeight: 500,
              color: "rgba(255,255,255,0.88)",
              margin: 0,
              letterSpacing: "-0.01em",
            }}>
              Follow broadly. Connect meaningfully.
            </p>
            <p style={{
              maxWidth: "460px",
              fontSize: "0.9rem",
              color: "rgba(255,255,255,0.48)",
              lineHeight: 1.75,
              margin: 0,
            }}>
              Reconnect with people from your companies, universities, teams, and
              communities — and discover where Kaenmai can lead.
            </p>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", justifyContent: "center" }}>
            <a
              href="/login"
              style={{
                display: "inline-flex", alignItems: "center", justifyContent: "center",
                height: "48px", padding: "0 2rem", borderRadius: "999px",
                background: "var(--teal)", color: "#fff", fontWeight: 600,
                fontSize: "0.95rem", textDecoration: "none",
              }}
            >
              Get started
            </a>
            <a
              href="/about"
              style={{
                display: "inline-flex", alignItems: "center", justifyContent: "center",
                height: "48px", padding: "0 2rem", borderRadius: "999px",
                background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.80)",
                fontWeight: 500, fontSize: "0.95rem", textDecoration: "none",
                border: "1.5px solid rgba(255,255,255,0.13)",
              }}
            >
              About
            </a>
          </div>

          <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap", justifyContent: "center" }}>
            {["Shared affiliations", "150 meaningful connections", "Follow up to 1,000"].map((t) => (
              <span key={t} style={{
                padding: "0.25rem 0.8rem", borderRadius: "999px",
                background: "rgba(13,148,136,0.14)", border: "1px solid rgba(13,148,136,0.22)",
                color: "rgba(255,255,255,0.65)", fontSize: "0.75rem", fontWeight: 500,
              }}>
                {t}
              </span>
            ))}
          </div>

        </div>
      </main>

      <footer className="k-landing-footer">
        <a href="/about">About</a>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
      </footer>
    </div>
  );
}

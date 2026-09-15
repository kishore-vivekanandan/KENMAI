import Link from "next/link";

/**
 * Shown to the author of a post or comment after an admin removes it. Others
 * never see removed content (the queries filter it out), so this banner is
 * author-only by construction. Links to the appeal form with the target
 * pre-selected. Mirrors the amber warning treatment on /account-suspended.
 */
export function RemovedContentBanner({
  targetType,
  targetId,
  reason,
}: {
  targetType: "post" | "comment";
  targetId: string;
  reason?: string | null;
}) {
  return (
    <div
      role="alert"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.4rem",
        border: "1px solid rgba(245,158,11,0.35)",
        background: "#FFFBEB",
        borderRadius: "10px",
        padding: "0.7rem 0.85rem",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "#92400E" }}>Removed by moderators</span>
      </div>
      {reason ? (
        <p style={{ fontSize: "0.78rem", color: "#92400E", margin: 0, lineHeight: 1.5 }}>Reason: {reason}</p>
      ) : null}
      <Link
        href={`/auth/appeal-request?type=${targetType}&id=${targetId}`}
        style={{ fontSize: "0.78rem", fontWeight: 600, color: "#92400E", textDecoration: "underline", width: "fit-content" }}
      >
        Appeal this decision →
      </Link>
    </div>
  );
}

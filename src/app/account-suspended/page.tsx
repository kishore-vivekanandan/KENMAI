import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AccountSuspendedPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const supabase = createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("account_status")
    .eq("id", session.user.id)
    .single();

  // If not suspended (never was, or reinstated), send them back to the app.
  if (!profile || profile.account_status !== "suspended") redirect("/feed");

  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--surface)", padding: "1.5rem" }}>
      <div style={{ background: "#fff", borderRadius: "16px", border: "1px solid var(--card-border)", boxShadow: "0 4px 24px rgba(0,0,0,0.07)", padding: "2.5rem 2rem", maxWidth: 440, width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: "1.25rem", textAlign: "center" }}>
        <div style={{ width: 52, height: 52, borderRadius: "999px", background: "rgba(245,158,11,0.10)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>

        <div>
          <h1 style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 0.4rem" }}>
            Your account is suspended
          </h1>
          <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.65 }}>
            Access to Kaenmai has been suspended following a review of activity on
            your account. Your profile is not visible to other members while
            suspended.
          </p>
        </div>

        <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.55 }}>
          If you believe this was a mistake, you can appeal by contacting us — we
          review every appeal.
        </p>

        <a
          href="mailto:kaenmai.admin@gmail.com?subject=Account%20suspension%20appeal"
          className="k-btn-primary"
          style={{ width: "100%", height: "44px", fontSize: "0.95rem", display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}
        >
          Appeal this decision
        </a>

        <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0 }}>
          Or email{" "}
          <a href="mailto:kaenmai.admin@gmail.com" style={{ color: "var(--teal)" }}>kaenmai.admin@gmail.com</a>
        </p>
      </div>
    </div>
  );
}

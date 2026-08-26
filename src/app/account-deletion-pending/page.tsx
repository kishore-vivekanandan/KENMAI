import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AccountDeletionPendingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const supabase = createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("account_status, scheduled_deletion_at")
    .eq("id", session.user.id)
    .single();

  // If account is active (user cancelled or never pending), go to feed
  if (!profile || profile.account_status !== "deletion_pending") redirect("/feed");

  const deletionDate = profile.scheduled_deletion_at
    ? new Date(profile.scheduled_deletion_at).toLocaleDateString("en-GB", {
        day: "numeric", month: "long", year: "numeric",
      })
    : "in 30 days";

  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--surface)", padding: "1.5rem" }}>
      <div style={{ background: "#fff", borderRadius: "16px", border: "1px solid var(--card-border)", boxShadow: "0 4px 24px rgba(0,0,0,0.07)", padding: "2.5rem 2rem", maxWidth: 440, width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: "1.25rem", textAlign: "center" }}>
        <div style={{ width: 52, height: 52, borderRadius: "999px", background: "rgba(220,38,38,0.08)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
          </svg>
        </div>

        <div>
          <h1 style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 0.4rem" }}>
            Your account is scheduled for deletion
          </h1>
          <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.65 }}>
            Your Kaenmai account and all associated data will be permanently deleted on{" "}
            <strong style={{ color: "var(--text-primary)" }}>{deletionDate}</strong>.
            Your profile is currently invisible to other users.
          </p>
        </div>

        <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.55 }}>
          Changed your mind? You can cancel the deletion and restore your account immediately.
        </p>

        <form action={async () => {
          "use server";
          const session = await auth();
          if (!session?.user) redirect("/login");
          const supabase = createClient();
          await supabase.from("profiles").update({
            account_status: "active",
            deletion_requested_at: null,
            scheduled_deletion_at: null,
          }).eq("id", session.user.id);
          redirect("/feed");
        }} style={{ width: "100%", display: "flex", flexDirection: "column", gap: "0.65rem" }}>
          <button
            type="submit"
            className="k-btn-primary"
            style={{ width: "100%", height: "44px", fontSize: "0.95rem" }}
          >
            Keep my account
          </button>
        </form>

        <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0 }}>
          If you didn&rsquo;t request this, please contact{" "}
          <a href="mailto:kaenmai.admin@gmail.com" style={{ color: "var(--teal)" }}>kaenmai.admin@gmail.com</a>
        </p>
      </div>
    </div>
  );
}

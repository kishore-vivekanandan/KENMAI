import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { guardDeletionPending } from "@/lib/guard-deletion";
import { guardAgeVerification } from "@/lib/guard-age";
import { AddAffiliation } from "@/features/affiliations/add-affiliation";
import { OnboardingContinue } from "@/features/onboarding/onboarding-continue";
import { createClient } from "@/lib/supabase/server";

export default async function OnboardingWelcomePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  await guardDeletionPending(session.user.id);
  await guardAgeVerification(session.user.id);

  // If they already have an affiliation, they don't need this — send to feed.
  const supabase = createClient();
  const { count } = await supabase
    .from("affiliations")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", session.user.id);
  const hasAffiliation = (count ?? 0) > 0;

  return (
    <div style={{ minHeight: "100dvh", background: "var(--surface)", padding: "2rem 1rem" }}>
      <div style={{ maxWidth: 560, margin: "0 auto", display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        <div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 0.5rem", letterSpacing: "-0.02em" }}>
            Welcome to Kaenmai
          </h1>
          <p style={{ fontSize: "0.95rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.65 }}>
            Kaenmai connects you with people you share an <strong>affiliation</strong> with —
            companies, universities, teams, communities. Add where you&rsquo;ve been, and
            we&rsquo;ll show you who else from your world is here.
          </p>
        </div>

        <div className="k-card">
          <h2 className="k-section-title" style={{ marginBottom: "0.35rem" }}>Add your first affiliation</h2>
          <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: "0 0 1.1rem", lineHeight: 1.6 }}>
            This is the one thing that makes Kaenmai work — everything (discovery,
            Vattams, help) keys off who you&rsquo;ve been alongside.
          </p>
          <AddAffiliation />
        </div>

        <OnboardingContinue hasAffiliation={hasAffiliation} />
      </div>
    </div>
  );
}

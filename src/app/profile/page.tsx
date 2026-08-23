import Image from "next/image";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { getMyAffiliations } from "@/features/affiliations/queries";
import { ProfileForm } from "@/features/profiles/profile-form";
import { AffiliationList } from "@/features/affiliations/affiliation-list";
import { AddAffiliation } from "@/features/affiliations/add-affiliation";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;

  const supabase = createClient();
  const [{ data: profile }, affiliations] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, avatar_url, headline, location, bio")
      .eq("id", userId)
      .single(),
    getMyAffiliations(userId),
  ]);

  return (
    <>
      <Navbar active="profile" />
      <div className="k-page">
        <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "2.5rem" }}>
          {profile?.avatar_url ? (
            <Image src={profile.avatar_url} alt="" width={72} height={72} style={{ borderRadius: "999px", border: "3px solid rgba(13,148,136,0.20)" }} />
          ) : (
            <div className="k-avatar-fallback" style={{ width: 72, height: 72, fontSize: "1.6rem" }}>
              {(profile?.display_name ?? session.user.email ?? "?").charAt(0).toUpperCase()}
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ fontWeight: 700, fontSize: "1.25rem", color: "var(--text-primary)", letterSpacing: "-0.01em", margin: 0 }}>
              {profile?.display_name ?? session.user.email}
            </h1>
            {profile?.headline && <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: "0.15rem 0 0" }}>{profile.headline}</p>}
            <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.1rem 0 0" }}>{session.user.email}</p>
          </div>
          {/* Sign out — visible on mobile only (hidden on desktop, lives in navbar there) */}
          <form
            action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}
            className="k-mobile-signout"
          >
            <button type="submit" className="k-mobile-signout-btn" aria-label="Sign out">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
            </button>
          </form>
        </div>

        <section className="k-card" style={{ marginBottom: "1.25rem" }}>
          <h2 className="k-section-title" style={{ marginBottom: "1.25rem" }}>Edit profile</h2>
          <ProfileForm
            displayName={profile?.display_name ?? null}
            headline={profile?.headline ?? null}
            location={profile?.location ?? null}
            bio={profile?.bio ?? null}
          />
        </section>

        <section className="k-card" style={{ marginBottom: "1.25rem" }}>
          <h2 className="k-section-title" style={{ marginBottom: "1.25rem" }}>Your affiliations</h2>
          <AffiliationList affiliations={affiliations} />
        </section>

        <section className="k-card">
          <h2 className="k-section-title" style={{ marginBottom: "1.25rem" }}>Add an affiliation</h2>
          <AddAffiliation />
        </section>
      </div>
      <BottomNav active="profile" />
    </>
  );
}

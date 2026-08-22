import Image from "next/image";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { getMyAffiliations } from "@/features/affiliations/queries";
import { ProfileForm } from "@/features/profiles/profile-form";
import { AffiliationList } from "@/features/affiliations/affiliation-list";
import { AddAffiliation } from "@/features/affiliations/add-affiliation";
import { Navbar } from "@/components/navbar";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;

  const supabase = createClient();
  let profile = null;
  let affiliations: Awaited<ReturnType<typeof getMyAffiliations>> = [];

  try {
    const [profileRes, affiliationsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("display_name, avatar_url, headline, location, bio")
        .eq("id", userId)
        .single(),
      getMyAffiliations(userId),
    ]);
    profile = profileRes.data;
    affiliations = affiliationsRes;
    if (profileRes.error) console.error("[profile] query error:", profileRes.error);
  } catch (e) {
    console.error("[profile] page error:", e);
    throw e;
  }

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
          <div>
            <h1 style={{ fontWeight: 700, fontSize: "1.25rem", color: "var(--text-primary)", letterSpacing: "-0.01em", margin: 0 }}>
              {profile?.display_name ?? session.user.email}
            </h1>
            {profile?.headline && <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: "0.15rem 0 0" }}>{profile.headline}</p>}
            <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.1rem 0 0" }}>{session.user.email}</p>
          </div>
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
    </>
  );
}

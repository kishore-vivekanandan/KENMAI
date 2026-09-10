import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { guardDeletionPending } from "@/lib/guard-deletion";
import { guardAgeVerification } from "@/lib/guard-age";
import { getMyBlocks } from "@/features/blocks/queries";
import { BlockButton } from "@/features/blocks/block-button";
import { createClient } from "@/lib/supabase/server";
import { getMyAffiliations } from "@/features/affiliations/queries";
import { getUserVattams } from "@/features/vattam/queries";
import { ProfileForm } from "@/features/profiles/profile-form";
import { SkillsForm } from "@/features/profiles/skills-form";
import { AffiliationsSection } from "@/features/affiliations/affiliations-section";
import { ProfileVisibilityToggle } from "@/features/profiles/profile-visibility-toggle";
import { PresenceToggle } from "@/features/profiles/presence-toggle";
import { DataExportButton } from "@/features/privacy/data-export-button";
import { DeleteAccountButton } from "@/features/privacy/delete-account-button";
import { getUserSessions } from "@/features/sessions/actions";
import { SessionList } from "@/features/sessions/session-list";
import { EnableNotificationsButton } from "@/features/notifications/enable-notifications-button";
import { NotificationPrefsToggles } from "@/features/notifications/notification-prefs-toggles";
import { AvatarUpload } from "@/features/profiles/avatar-upload";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";
import type { AvailabilityKind } from "@/lib/types/vattam";

const AVAILABILITY_LABEL: Record<AvailabilityKind, string> = {
  questions:   "Questions",
  mentorship:  "Mentorship",
  coffee_chat: "Coffee chat",
};

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  await guardDeletionPending(session.user.id);
  await guardAgeVerification(session.user.id);
  const userId = session.user.id;

  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  const cookieName = isProd ? "__Secure-authjs.session-token" : "authjs.session-token";
  const currentSessionToken = cookieStore.get(cookieName)?.value || "";

  const supabase = createClient();
  const [{ data: profile }, affiliations, { data: profileSkills }, myVattams, myBlocks, sessions] =
    await Promise.all([
      supabase.from("profiles").select("display_name, avatar_url, headline, location, bio, profile_visibility, presence_enabled, notify_interactions, notify_kalam, notify_network").eq("id", userId).single(),
      getMyAffiliations(userId),
      supabase.from("profile_skills").select("skills, interests").eq("profile_id", userId).maybeSingle(),
      getUserVattams(userId),
      getMyBlocks(userId),
      getUserSessions(userId),
    ]);
  
  // Removed legacy session.user.sessionToken access

  return (
    <>
      <Navbar active="profile" />
      <div className="k-page">
        <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "2.5rem" }}>
          <AvatarUpload
            currentUrl={profile?.avatar_url ?? null}
            displayName={profile?.display_name ?? null}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ fontWeight: 700, fontSize: "1.25rem", color: "var(--text-primary)", letterSpacing: "-0.01em", margin: 0 }}>
              {profile?.display_name ?? session.user.email}
            </h1>
            {profile?.headline && <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: "0.15rem 0 0" }}>{profile.headline}</p>}
            <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.1rem 0 0" }}>{session.user.email}</p>
            <Link
              href={`/people/${userId}`}
              style={{ fontSize: "0.75rem", color: "var(--teal)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.2rem", marginTop: "0.3rem" }}
            >
              View public profile →
            </Link>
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
          <h2 className="k-section-title" style={{ marginBottom: "1.25rem" }}>Affiliations</h2>
          <AffiliationsSection affiliations={affiliations} />
        </section>

        <section className="k-card" style={{ marginBottom: "1.25rem" }}>
          <h2 className="k-section-title" style={{ marginBottom: "1.25rem" }}>Interests & Skills</h2>
          <SkillsForm
            skills={profileSkills?.skills ?? []}
            interests={profileSkills?.interests ?? []}
          />
        </section>

        {myVattams.length > 0 && (
          <section className="k-card">
            <h2 className="k-section-title" style={{ marginBottom: "1.25rem" }}>Your Vattams</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {myVattams.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <Link
                      href={`/discovery/${m.vattam.slug}`}
                      style={{
                        fontWeight: 600,
                        fontSize: "0.9rem",
                        color: "var(--text-primary)",
                        textDecoration: "none",
                      }}
                    >
                      {m.vattam.emoji} {m.vattam.name}
                    </Link>
                    {m.can_help_with.length > 0 && (
                      <p
                        style={{
                          fontSize: "0.8rem",
                          color: "var(--text-secondary)",
                          margin: "0.2rem 0 0",
                        }}
                      >
                        Helps with: {m.can_help_with.join(", ")}
                      </p>
                    )}
                  </div>
                  {m.availability.length > 0 && (
                    <span
                      style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}
                    >
                      {m.availability
                        .map((a) => AVAILABILITY_LABEL[a as AvailabilityKind])
                        .join(", ")}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <p
              style={{
                fontSize: "0.78rem",
                color: "var(--text-muted)",
                marginTop: "1rem",
                marginBottom: 0,
              }}
            >
              Manage membership from each Vattam&rsquo;s page.
            </p>
          </section>
        )}

        <Link
          href="/account/privacy"
          style={{ display: "block", textDecoration: "none", color: "inherit" }}
        >
          <section className="k-card" style={{ marginTop: "1.25rem", cursor: "pointer" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h2 className="k-section-title" style={{ margin: "0 0 0.75rem 0" }}>Privacy &amp; data</h2>
              <span style={{ fontSize: "0.9rem", color: "var(--teal)", fontWeight: 500 }}>→</span>
            </div>
            <p style={{ fontSize: "0.87rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
              Notifications, session management, data export, and account deletion.
            </p>
          </section>
        </Link>
      </div>
      <BottomNav active="profile" />
    </>
  );
}

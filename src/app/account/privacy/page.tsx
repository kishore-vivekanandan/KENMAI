import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { getMyBlocks } from "@/features/blocks/queries";
import { BlockButton } from "@/features/blocks/block-button";
import { createClient } from "@/lib/supabase/server";
import { getUserSessions } from "@/features/sessions/actions";
import { SessionList } from "@/features/sessions/session-list";
import { EnableNotificationsButton } from "@/features/notifications/enable-notifications-button";
import { NotificationPrefsToggles } from "@/features/notifications/notification-prefs-toggles";
import { ProfileVisibilityToggle } from "@/features/profiles/profile-visibility-toggle";
import { PresenceToggle } from "@/features/profiles/presence-toggle";
import { DataExportButton } from "@/features/privacy/data-export-button";
import { DeleteAccountButton } from "@/features/privacy/delete-account-button";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";

export default async function PrivacyPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const userId = session.user.id;

  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  const cookieName = isProd ? "__Secure-authjs.session-token" : "authjs.session-token";
  const currentSessionToken = cookieStore.get(cookieName)?.value || "";

  const supabase = createClient();
  const [
    { data: profile },
    myBlocks,
    sessions,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, avatar_url, headline, location, bio, profile_visibility, presence_enabled, notify_interactions, notify_kalam, notify_network")
      .eq("id", userId)
      .single(),
    getMyBlocks(userId),
    getUserSessions(userId),
  ]);

  return (
    <>
      <Navbar active="profile" />
      <div className="k-page">
        <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1rem" }}>
          <button
            onClick={() => window.history.back()}
            style={{
              height: "38px",
              width: "38px",
              borderRadius: "50%",
              background: "var(--card-bg)",
              border: "1px solid var(--card-border)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 5l-7 7 7 7"/>
            </svg>
          </button>
          <h1 style={{ fontWeight: 700, fontSize: "1.25rem", color: "var(--text-primary)", margin: 0 }}>Privacy &amp; data</h1>
        </div>

        <section className="k-card" style={{ marginBottom: "1.25rem" }}>
          {/* 0. Push notifications */}
          <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 0.35rem" }}>Notifications</p>
          <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: "0 0 0.85rem", lineHeight: 1.6 }}>
            Get notified on this device when someone messages, mentions, or connects with you —
            even when Kaenmai is closed. On iPhone, add Kaenmai to your home screen first, then
            open it from there.
          </p>
          <EnableNotificationsButton />

          <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: "1.1rem 0 0.6rem" }}>Notify me about</p>
          <NotificationPrefsToggles
            initial={{
              notify_interactions: profile?.notify_interactions ?? true,
              notify_kalam: profile?.notify_kalam ?? true,
              notify_network: profile?.notify_network ?? true,
            }}
          />

          <hr style={{ border: "none", borderTop: "1px solid var(--card-border)", margin: "1.25rem 0" }} />

          {/* 1. Profile visibility */}
          <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 0.5rem" }}>Profile visibility</p>
          <ProfileVisibilityToggle
            initialVisibility={(profile?.profile_visibility ?? "public") as "public" | "connections_only"}
          />

          <hr style={{ border: "none", borderTop: "1px solid var(--card-border)", margin: "1.25rem 0" }} />

          {/* 2. Active sessions */}
          <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 0.5rem" }}>Active sessions</p>
          <SessionList sessions={sessions || []} currentSessionToken={currentSessionToken} userId={userId} />

          <hr style={{ border: "none", borderTop: "1px solid var(--card-border)", margin: "1.25rem 0" }} />

          {/* 3. Activity status (online presence) */}
          <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 0.5rem" }}>Activity status</p>
          <PresenceToggle initialEnabled={profile?.presence_enabled ?? true} />

          <hr style={{ border: "none", borderTop: "1px solid var(--card-border)", margin: "1.25rem 0" }} />

          {/* 3. Data export */}
          <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 0.35rem" }}>Download your data</p>
          <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: "0 0 0.85rem", lineHeight: 1.6 }}>
            Under GDPR Article 20 you have the right to a portable copy of all personal data
            you have provided to Kaenmai.
          </p>
          <DataExportButton />
          <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: "0.6rem 0 0", lineHeight: 1.5 }}>
            Includes profile, affiliations, posts, comments, reactions, connections,
            messages sent, and Vattam memberships. Does not include messages sent to you by others.
          </p>

          <hr style={{ border: "none", borderTop: "1px solid var(--card-border)", margin: "1.25rem 0" }} />

          {/* 3. Delete account */}
          <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 0.35rem" }}>Delete account</p>
          <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: "0 0 0.85rem", lineHeight: 1.6 }}>
            Permanently delete your Kaenmai account and all associated data.
            You will have a 30-day grace period to change your mind.
          </p>
          <DeleteAccountButton />
          {myBlocks.length > 0 && (
            <>
              <hr style={{ border: "none", borderTop: "1px solid var(--card-border)", margin: "1.25rem 0" }} />
              <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 0.75rem" }}>Blocked users</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                {myBlocks.map((b) => {
                  const p = b.blocked;
                  const name = p?.display_name ?? "Unknown";
                  return (
                    <div key={b.blocked_id} style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                      <div className="k-avatar-fallback" style={{ width: 34, height: 34, fontSize: "0.85rem", flexShrink: 0 }}>
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontWeight: 600, fontSize: "0.875rem", color: "var(--text-primary)", margin: 0 }}>{name}</p>
                        {p?.headline && <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.05rem 0 0" }}>{p.headline}</p>}
                      </div>
                      <BlockButton targetId={b.blocked_id} initialBlocked={true} />
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>
      <BottomNav active="profile" />
    </>
  );
}

import Image from "next/image";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import { getUnreadCount, getNotifications } from "@/features/notifications/queries";
import { getUnreadMessageCount, getConversations } from "@/features/messaging/queries";
import { BellButton } from "@/features/notifications/bell-button";
import { MessagesButton } from "@/features/messaging/messages-button";
import { SearchInput } from "@/features/search/search-input";
import { AvatarCacheWriter } from "@/components/avatar-cache";

function NavAvatar({ avatarUrl, displayName, size }: { avatarUrl: string | null; displayName: string | null; size: number }) {
  const initial = (displayName ?? "?").charAt(0).toUpperCase();
  if (avatarUrl) {
    return <Image src={avatarUrl} alt="" width={size} height={size} style={{ borderRadius: "999px", flexShrink: 0, objectFit: "cover" }} />;
  }
  return (
    <span style={{ width: size, height: size, borderRadius: "999px", background: "var(--teal)", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.45, fontWeight: 700, flexShrink: 0 }}>
      {initial}
    </span>
  );
}

function IconCompass() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
    </svg>
  );
}

function IconFeed() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>
    </svg>
  );
}

function IconUsers() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}

function IconSignOut() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
      <polyline points="16 17 21 12 16 7"/>
      <line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  );
}

type NavbarProps = {
  active?: "discover" | "feed" | "connections" | "profile";
};

export async function Navbar({ active }: NavbarProps) {
  const session = await auth();
  const userId = session?.user?.id;

  const [notifCount, msgCount, notifs, convs, adminProfile, profile] = userId
    ? await Promise.all([
        getUnreadCount(userId),
        getUnreadMessageCount(userId),
        getNotifications(userId),
        getConversations(userId),
        (async () => {
          const adminId = process.env.KAENMAI_ADMIN_PROFILE_ID;
          if (!adminId || adminId === userId) return null;
          const { createClient } = await import("@/lib/supabase/server");
          const supabase = createClient();
          const { data } = await supabase
            .from("profiles")
            .select("id, display_name, avatar_url, headline")
            .eq("id", adminId)
            .maybeSingle();
          return data as { id: string; display_name: string | null; avatar_url: string | null; headline: string | null } | null;
        })(),
        (async () => {
          const { createClient } = await import("@/lib/supabase/server");
          const supabase = createClient();
          const { data } = await supabase
            .from("profiles")
            .select("display_name, avatar_url")
            .eq("id", userId)
            .maybeSingle();
          return data as { display_name: string | null; avatar_url: string | null } | null;
        })(),
      ])
    : [0, 0, [], [], null, null];

  return (
    <nav className="k-navbar">
      <AvatarCacheWriter url={profile?.avatar_url ?? null} />
      <div className="k-navbar-inner">
        {/* Logo → Feed */}
        <Link href="/feed" className="k-logo">
          <Image src="/logo-white.png" alt="Kaenmai" width={60} height={60} priority style={{ flexShrink: 0 }} />
          <span>
            <span className="k-logo-text">Kaenmai</span>
            <span className="k-logo-ta" lang="ta">கேண்மை</span>
          </span>
        </Link>

        <SearchInput />

        {/* Nav links — Feed first, Discover second */}
        <div className="k-nav-links">
          <Link href="/feed" className={`k-nav-link${active === "feed" ? " active" : ""}`}>
            <IconFeed />
            Feed
          </Link>
          <Link href="/discovery" className={`k-nav-link${active === "discover" ? " active" : ""}`}>
            <IconCompass />
            Discover
          </Link>
          <Link href="/connections" className={`k-nav-link${active === "connections" ? " active" : ""}`}>
            <IconUsers />
            Connections
          </Link>
          <Link href="/profile" className={`k-nav-link${active === "profile" ? " active" : ""}`}>
            <NavAvatar avatarUrl={profile?.avatar_url ?? null} displayName={profile?.display_name ?? null} size={24} />
            Profile
          </Link>
        </div>

        {/* Right: notification bell + messages + sign out */}
        <div className="k-nav-right">
          {userId && (
            <>
              <BellButton
                initialCount={notifCount}
                initialNotifs={notifs}
                userId={userId}
              />
              <MessagesButton
                initialCount={msgCount}
                initialConversations={convs}
                userId={userId}
                adminProfile={adminProfile ?? null}
              />
            </>
          )}
          <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
            <button type="submit" className="k-signout-btn">
              <IconSignOut />
              Sign out
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { getUnreadCount } from "@/features/notifications/queries";
import { getUnreadMessageCount, getConversations } from "@/features/messaging/queries";
import { getNotifications } from "@/features/notifications/queries";
import { BellButton } from "@/features/notifications/bell-button";
import { MessagesButton } from "@/features/messaging/messages-button";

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

function IconUser() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
    </svg>
  );
}

function LogoMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden>
      <circle cx="10" cy="14" r="8" fill="none" stroke="#14B8A8" strokeWidth="2" opacity="0.9"/>
      <circle cx="18" cy="14" r="8" fill="none" stroke="#14B8A8" strokeWidth="2" opacity="0.55"/>
      <ellipse cx="14" cy="14" rx="3.2" ry="6.5" fill="#14B8A8" opacity="0.22"/>
    </svg>
  );
}

type NavbarProps = {
  active?: "discover" | "feed" | "connections" | "profile";
};

export async function Navbar({ active }: NavbarProps) {
  // Fetch user + unread counts server-side (parallel)
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Only fetch counts if authenticated
  const [notifCount, msgCount, notifs, convs] = user
    ? await Promise.all([
        getUnreadCount(),
        getUnreadMessageCount(),
        getNotifications(),
        getConversations(),
      ])
    : [0, 0, [], []];

  return (
    <nav className="k-navbar">
      <div className="k-navbar-inner">
        {/* Logo */}
        <Link href="/dashboard" className="k-logo">
          <LogoMark />
          <span>
            <span className="k-logo-text">Kaenmai</span>
            <span className="k-logo-ta" lang="ta">கேண்மை</span>
          </span>
        </Link>

        {/* Nav links */}
        <div className="k-nav-links">
          <Link href="/dashboard" className={`k-nav-link${active === "discover" ? " active" : ""}`}>
            <IconCompass />
            Discover
          </Link>
          <Link href="/feed" className={`k-nav-link${active === "feed" ? " active" : ""}`}>
            <IconFeed />
            Feed
          </Link>
          <Link href="/connections" className={`k-nav-link${active === "connections" ? " active" : ""}`}>
            <IconUsers />
            Connections
          </Link>
          <Link href="/profile" className={`k-nav-link${active === "profile" ? " active" : ""}`}>
            <IconUser />
            Profile
          </Link>
        </div>

        {/* Right: notification bell + messages + sign out */}
        <div className="k-nav-right">
          {user && (
            <>
              <BellButton
                initialCount={notifCount}
                initialNotifs={notifs}
                userId={user.id}
              />
              <MessagesButton
                initialCount={msgCount}
                initialConversations={convs}
                userId={user.id}
              />
            </>
          )}
          <form action={signOut}>
            <button type="submit" className="k-signout-btn">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}

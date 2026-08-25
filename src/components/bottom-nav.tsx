import Image from "next/image";
import Link from "next/link";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";

function IconFeed() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>
    </svg>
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

function IconUsers() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}

function ProfileIcon({ avatarUrl, displayName, active }: { avatarUrl: string | null; displayName: string | null; active: boolean }) {
  const initial = (displayName ?? "?").charAt(0).toUpperCase();
  if (avatarUrl) {
    return (
      <span style={{ width: 24, height: 24, borderRadius: "999px", overflow: "hidden", display: "inline-flex", flexShrink: 0, outline: active ? "2px solid var(--teal)" : "2px solid transparent", outlineOffset: 1 }}>
        <Image src={avatarUrl} alt="" width={24} height={24} style={{ objectFit: "cover" }} />
      </span>
    );
  }
  return (
    <span style={{ width: 24, height: 24, borderRadius: "999px", background: active ? "var(--teal)" : "rgba(13,148,136,0.45)", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "0.6rem", fontWeight: 700, flexShrink: 0 }}>
      {initial}
    </span>
  );
}

type BottomNavProps = {
  active?: "feed" | "discover" | "connections" | "profile";
};

export async function BottomNav({ active }: BottomNavProps) {
  const session = await auth();
  const userId = session?.user?.id;

  let avatarUrl: string | null = null;
  let displayName: string | null = null;
  if (userId) {
    const supabase = createClient();
    const { data } = await supabase
      .from("profiles")
      .select("display_name, avatar_url")
      .eq("id", userId)
      .maybeSingle();
    avatarUrl = data?.avatar_url ?? null;
    displayName = data?.display_name ?? null;
  }

  return (
    <nav className="k-bottom-nav" aria-label="Main navigation">
      <Link href="/feed" className={`k-bottom-nav-item${active === "feed" ? " active" : ""}`}>
        <IconFeed />
        <span>Feed</span>
      </Link>
      <Link href="/discovery" className={`k-bottom-nav-item${active === "discover" ? " active" : ""}`}>
        <IconCompass />
        <span>Discover</span>
      </Link>
      <Link href="/connections" className={`k-bottom-nav-item${active === "connections" ? " active" : ""}`}>
        <IconUsers />
        <span>Connect</span>
      </Link>
      <Link href="/profile" className={`k-bottom-nav-item${active === "profile" ? " active" : ""}`}>
        <ProfileIcon avatarUrl={avatarUrl} displayName={displayName} active={active === "profile"} />
        <span>Profile</span>
      </Link>
    </nav>
  );
}

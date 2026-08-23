import Link from "next/link";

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

function IconUser() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
    </svg>
  );
}

type BottomNavProps = {
  active?: "feed" | "discover" | "connections" | "profile";
};

export function BottomNav({ active }: BottomNavProps) {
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
        <IconUser />
        <span>Profile</span>
      </Link>
    </nav>
  );
}

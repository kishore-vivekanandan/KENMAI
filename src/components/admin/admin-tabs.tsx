"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { name: "Metrics", href: "/admin/metrics" },
  { name: "Reports", href: "/admin/reports" },
  { name: "Vattams", href: "/admin/vattams" },
  { name: "Roots", href: "/admin/roots" },
  { name: "Invites", href: "/admin/invites" },
  { name: "Recovery", href: "/admin/recovery" },
  { name: "Appeals", href: "/admin/appeals" },
];

export function AdminTabs() {
  const pathname = usePathname();

  return (
    <nav style={{ display: "flex", gap: "0.5rem", marginBottom: "2rem", borderBottom: "1px solid var(--card-border)" }}>
      {TABS.map((tab) => {
        const isActive = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={isActive ? "k-btn-primary" : "k-btn-ghost"}
            style={{
              fontSize: "0.85rem",
              padding: "0.65rem 1rem",
              borderBottom: isActive ? "2px solid var(--text-primary)" : "2px solid transparent",
              borderRadius: "0",
              borderRight: "none",
              borderLeft: "none",
              transition: "all 0.2s",
              backgroundColor: isActive ? "var(--surface)" : "transparent",
              color: isActive ? "var(--teal)" : "var(--text-secondary)",
            }}
          >
            {tab.name}
          </Link>
        );
      })}
    </nav>
  );
}

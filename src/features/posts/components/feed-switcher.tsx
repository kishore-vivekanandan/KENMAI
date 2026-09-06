"use client";

import { useRouter, useSearchParams } from "next/navigation";

type View = "everyone" | "me";

export function FeedSwitcher() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentView = (searchParams.get("view") as View) ?? "everyone";

  const switchView = (view: View) => {
    const params = new URLSearchParams(searchParams.toString());
    if (view === "everyone") {
      params.delete("view");
    } else {
      params.set("view", view);
    }
    router.push(`/feed?${params.toString()}`);
  };

  return (
    <div className="k-feed-switcher-container" style={{
      display: "inline-flex",
      padding: "2px",
      backgroundColor: "var(--surface)",
      borderRadius: "9999px",
      border: "1px solid var(--border)",
      alignItems: "center",
      userSelect: "none",
    }}>
      <button
        onClick={() => switchView("everyone")}
        style={{
          padding: "4px 16px",
          borderRadius: "9999px",
          fontSize: "0.8rem",
          fontWeight: "600",
          border: "none",
          cursor: "pointer",
          transition: "all 0.2s ease",
          backgroundColor: currentView === "everyone" ? "var(--background)" : "transparent",
          color: currentView === "everyone" ? "var(--text-primary)" : "var(--text-secondary)",
        }}
      >
        Everyone
      </button>
      <button
        onClick={() => switchView("me")}
        style={{
          padding: "4px 16px",
          borderRadius: "9999px",
          fontSize: "0.8rem",
          fontWeight: "600",
          border: "none",
          cursor: "pointer",
          transition: "all 0.2s ease",
          backgroundColor: currentView === "me" ? "var(--background)" : "transparent",
          color: currentView === "me" ? "var(--text-primary)" : "var(--text-secondary)",
        }}
      >
        Me
      </button>
    </div>
  );
}

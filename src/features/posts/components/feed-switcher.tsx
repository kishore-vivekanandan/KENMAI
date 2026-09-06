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
      display: "flex",
      padding: "0.2rem",
      backgroundColor: "var(--surface)",
      borderRadius: "9999px",
      width: "fit-content",
      border: "1px solid var(--border)",
      alignItems: "center",
    }}>
      <button
        onClick={() => switchView("everyone")}
        style={{
          padding: "0.3rem 1rem",
          borderRadius: "9999px",
          fontSize: "0.8rem",
          fontWeight: "600",
          border: "none",
          cursor: "pointer",
          transition: "all 0.2s ease",
          backgroundColor: currentView === "everyone" ? "var(--background)" : "transparent",
          color: currentView === "everyone" ? "var(--text-primary)" : "var(--text-secondary)",
          boxShadow: currentView === "everyone" ? "0 1px 2px rgba(0,0,0,0.1)" : "none",
        }}
      >
        Everyone
      </button>
      <button
        onClick={() => switchView("me")}
        style={{
          padding: "0.3rem 1rem",
          borderRadius: "9999px",
          fontSize: "0.8rem",
          fontWeight: "600",
          border: "none",
          cursor: "pointer",
          transition: "all 0.2s ease",
          backgroundColor: currentView === "me" ? "var(--background)" : "transparent",
          color: currentView === "me" ? "var(--text-primary)" : "var(--text-secondary)",
          boxShadow: currentView === "me" ? "0 1px 2px rgba(0,0,0,0.1)" : "none",
        }}
      >
        Me
      </button>
    </div>
  );
}

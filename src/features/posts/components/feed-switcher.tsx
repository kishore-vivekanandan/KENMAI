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
      padding: "0.25rem",
      backgroundColor: "var(--surface)",
      borderRadius: "0.75rem",
      width: "fit-content",
      margin: "0 0 1.5rem 0",
      border: "1px solid var(--border)",
    }}>
      <button
        onClick={() => switchView("everyone")}
        className={`k-btn-ghost ${currentView === "everyone" ? "k-btn-active" : ""}`}
        style={{
          padding: "0.4rem 1rem",
          borderRadius: "0.5rem",
          fontSize: "0.875rem",
          fontWeight: "500",
          transition: "all 0.2s ease",
          border: "none",
          backgroundColor: currentView === "everyone" ? "var(--background)" : "transparent",
          color: currentView === "everyone" ? "var(--text-primary)" : "var(--text-secondary)",
          boxShadow: currentView === "everyone" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
        }}
      >
        Everyone
      </button>
      <button
        onClick={() => switchView("me")}
        className={`k-btn-ghost ${currentView === "me" ? "k-btn-active" : ""}`}
        style={{
          padding: "0.4rem 1rem",
          borderRadius: "0.5rem",
          fontSize: "0.875rem",
          fontWeight: "500",
          transition: "all 0.2s ease",
          border: "none",
          backgroundColor: currentView === "me" ? "var(--background)" : "transparent",
          color: currentView === "me" ? "var(--text-primary)" : "var(--text-secondary)",
          boxShadow: currentView === "me" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
        }}
      >
        Me
      </button>
    </div>
  );
}

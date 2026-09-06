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
    <div
      className="k-feed-switcher-container"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "20px",
        userSelect: "none",
      }}
    >
      <button
        onClick={() => switchView("everyone")}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          padding: "6px 2px",
          fontSize: "0.8rem",
          fontWeight: currentView === "everyone" ? "600" : "500",
          border: "none",
          background: "transparent",
          color:
            currentView === "everyone"
              ? "var(--text-primary)"
              : "var(--text-secondary)",
          cursor: "pointer",
          transition: "color 0.2s ease",
        }}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="9" cy="7" r="3" />
          <circle cx="16" cy="8" r="2.5" />
          <path d="M3 20c0-4 2.7-6 6-6s6 2 6 6" />
          <path d="M14 14c3-.5 6 1.3 7 4.5" />
        </svg>
        Kaenmai
      </button>

      <button
        onClick={() => switchView("me")}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          padding: "6px 2px",
          fontSize: "0.8rem",
          fontWeight: currentView === "me" ? "600" : "500",
          border: "none",
          background: "transparent",
          color:
            currentView === "me"
              ? "var(--text-primary)"
              : "var(--text-secondary)",
          cursor: "pointer",
          transition: "color 0.2s ease",
        }}
      >
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c0-4 3.5-7 8-7s8 3 8 7" />
      </svg>
        My Posts
      </button>
    </div>
  );
}

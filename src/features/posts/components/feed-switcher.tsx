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
        gap: "10px",
        userSelect: "none",
        marginRight: "10px"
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
              ? "#1a9488"
              : "#9ca3af",
          cursor: "pointer",
          transition: "color 0.2s ease",
        }}
      >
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
              ? "#1a9488"
              : "#9ca3af",
          cursor: "pointer",
          transition: "color 0.2s ease",
        }}
      >
        My Posts
      </button>
    </div>
  );
}

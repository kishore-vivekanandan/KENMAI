"use client";

import { useRouter, useSearchParams } from "next/navigation";

export type FeedView = "everyone" | "me";

type FeedSwitcherProps = {
  /**
   * Optional navigation handler. When provided, clicks are delegated to this
   * callback instead of the internal router.push — the parent then owns both
   * the navigation and its loading state. When omitted, the switcher
   * navigates on its own (standalone usage).
   */
  onSwitch?: (view: FeedView) => void;
};

export function FeedSwitcher({ onSwitch }: FeedSwitcherProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentView = (searchParams.get("view") as FeedView) ?? "everyone";

  const switchView = (view: FeedView) => {
    if (onSwitch) {
      onSwitch(view);
      return;
    }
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

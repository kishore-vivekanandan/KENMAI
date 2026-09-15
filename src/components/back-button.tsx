"use client";

import { useRouter } from "next/navigation";

/**
 * Returns to the previous page via browser history, so "back" respects wherever
 * the user actually came from instead of a hardcoded destination. Falls back to
 * `fallback` when there is no in-app history (direct load / external referrer).
 *
 * Two looks: the default round icon button, and a `k-back` text link ("← Back")
 * that matches the inline back links used on detail pages.
 */
export function BackButton({
  variant = "icon",
  label = "← Back",
  fallback = "/",
}: {
  variant?: "icon" | "link";
  label?: string;
  fallback?: string;
}) {
  const router = useRouter();

  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallback);
    }
  };

  if (variant === "link") {
    return (
      <button
        type="button"
        onClick={goBack}
        className="k-back"
        style={{ marginBottom: "1.5rem", display: "inline-flex", background: "none", border: "none", padding: 0, cursor: "pointer" }}
      >
        {label}
      </button>
    );
  }

  return (
    <button
      onClick={goBack}
      style={{
        height: "38px",
        width: "38px",
        borderRadius: "50%",
        background: "var(--card-bg)",
        border: "1px solid var(--card-border)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 12H5M12 5l-7 7 7 7"/>
      </svg>
    </button>
  );
}

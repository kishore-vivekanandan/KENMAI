"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app error]", error);
  }, [error]);

  return (
    <div style={{
      minHeight: "100dvh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "1rem",
      padding: "2rem",
      background: "var(--surface)",
    }}>
      <p style={{ fontSize: "1.1rem", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
        Something went wrong
      </p>
      <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", margin: 0, textAlign: "center" }}>
        {error.message || "An unexpected error occurred."}
      </p>
      <div style={{ display: "flex", gap: "0.75rem" }}>
        <button onClick={reset} className="k-btn-primary" style={{ height: "38px", fontSize: "0.85rem" }}>
          Try again
        </button>
        <Link href="/feed" className="k-btn-outline" style={{ height: "38px", fontSize: "0.85rem", display: "inline-flex", alignItems: "center" }}>
          Go to feed
        </Link>
      </div>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { exportMyData } from "./actions";

export function DataExportButton() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function handleExport() {
    setError(null);
    setDone(false);
    startTransition(async () => {
      const result = await exportMyData();
      if ("error" in result) {
        setError(result.error);
        return;
      }
      // Trigger browser download
      const blob = new Blob([result.data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setDone(true);
      setTimeout(() => setDone(false), 4000);
    });
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
      <button
        type="button"
        onClick={handleExport}
        disabled={isPending}
        className="k-btn-outline"
        style={{ height: "38px", fontSize: "0.85rem", display: "inline-flex", alignItems: "center", gap: "0.5rem" }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        {isPending ? "Preparing export…" : "Download my data"}
      </button>
      {done && (
        <span style={{ fontSize: "0.82rem", color: "var(--teal)", fontWeight: 500 }}>
          ✓ Download started
        </span>
      )}
      {error && (
        <span role="alert" style={{ fontSize: "0.82rem", color: "#dc2626" }}>{error}</span>
      )}
    </div>
  );
}

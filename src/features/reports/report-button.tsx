"use client";

import { useState } from "react";
import { ReportModal } from "@/features/reports/report-modal";

export function ReportButton({
  targetType,
  targetId,
  label = "Report",
}: {
  targetType: "post" | "comment" | "user";
  targetId: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontSize: "0.75rem", fontFamily: "inherit", padding: "0.1rem 0.25rem", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
        title={`Report this ${targetType}`}
        aria-label={`Report this ${targetType}`}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>
        </svg>
        {label}
      </button>
      {open && (
        <ReportModal
          target={{ type: targetType, id: targetId }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

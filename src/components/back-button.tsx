"use client";

export function BackButton() {
  return (
    <button
      onClick={() => window.history.back()}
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

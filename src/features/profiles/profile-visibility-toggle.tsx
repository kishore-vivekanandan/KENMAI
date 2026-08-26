"use client";

import { useState, useTransition } from "react";
import { updateProfileVisibility } from "./visibility-actions";

export function ProfileVisibilityToggle({
  initialVisibility,
}: {
  initialVisibility: "public" | "connections_only";
}) {
  const [visibility, setVisibility] = useState(initialVisibility);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleChange(val: "public" | "connections_only") {
    setVisibility(val);
    setError(null);
    startTransition(async () => {
      const result = await updateProfileVisibility(val);
      if (result.error) {
        setVisibility(initialVisibility);
        setError(result.error);
      }
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
      {(["public", "connections_only"] as const).map((val) => (
        <label
          key={val}
          style={{ display: "flex", alignItems: "flex-start", gap: "0.65rem", cursor: "pointer", padding: "0.6rem 0.75rem", borderRadius: "8px", border: `1.5px solid ${visibility === val ? "var(--teal)" : "var(--card-border)"}`, background: visibility === val ? "rgba(13,148,136,0.04)" : "#fff", opacity: isPending ? 0.6 : 1 }}
        >
          <input
            type="radio"
            name="profile_visibility"
            value={val}
            checked={visibility === val}
            onChange={() => handleChange(val)}
            style={{ accentColor: "var(--teal)", marginTop: "0.15rem", flexShrink: 0 }}
            disabled={isPending}
          />
          <div>
            <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
              {val === "public" ? "Everyone" : "Connections only"}
            </p>
            <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: "0.15rem 0 0", lineHeight: 1.5 }}>
              {val === "public"
                ? "Your full profile is visible to all Kaenmai members."
                : "Bio, skills, and Vattams are hidden from non-connections. Affiliations remain visible to help people find you."}
            </p>
          </div>
        </label>
      ))}
      {error && <p role="alert" style={{ fontSize: "0.78rem", color: "#dc2626", margin: 0 }}>{error}</p>}
    </div>
  );
}

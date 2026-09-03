"use client";

import { useState, useTransition } from "react";
import { updatePresenceEnabled } from "./presence-actions";

export function PresenceToggle({ initialEnabled }: { initialEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleChange(val: boolean) {
    if (val === enabled) return;
    setEnabled(val);
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updatePresenceEnabled(val);
      if (result.error) {
        setEnabled(enabled); // revert
        setError(result.error);
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }
    });
  }

  const options: { value: boolean; title: string; description: string }[] = [
    {
      value: true,
      title: "Show my activity status",
      description:
        "Other members see a dot when you're online or recently active, and you see theirs.",
    },
    {
      value: false,
      title: "Hidden",
      description:
        "You appear offline to everyone, and you won't see anyone else's status either.",
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
      {options.map((opt) => (
        <label
          key={String(opt.value)}
          style={{ display: "flex", alignItems: "flex-start", gap: "0.65rem", cursor: isPending ? "wait" : "pointer", padding: "0.6rem 0.75rem", borderRadius: "8px", border: `1.5px solid ${enabled === opt.value ? "var(--teal)" : "var(--card-border)"}`, background: enabled === opt.value ? "rgba(13,148,136,0.04)" : "#fff", opacity: isPending ? 0.6 : 1, transition: "border-color 0.15s, background 0.15s" }}
        >
          <input
            type="radio"
            name="presence_enabled"
            value={String(opt.value)}
            checked={enabled === opt.value}
            onChange={() => handleChange(opt.value)}
            style={{ accentColor: "var(--teal)", marginTop: "0.15rem", flexShrink: 0 }}
            disabled={isPending}
          />
          <div>
            <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
              {opt.title}
            </p>
            <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: "0.15rem 0 0", lineHeight: 1.5 }}>
              {opt.description}
            </p>
          </div>
        </label>
      ))}
      <div style={{ height: "1.2rem", display: "flex", alignItems: "center" }}>
        {isPending && <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>Saving…</span>}
        {saved && !isPending && <span style={{ fontSize: "0.78rem", color: "var(--teal)", fontWeight: 500 }}>✓ Saved</span>}
        {error && <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626" }}>{error}</span>}
      </div>
    </div>
  );
}

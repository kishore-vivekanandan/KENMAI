"use client";

import { useState, useTransition } from "react";
import { updateNotificationPref } from "./notification-prefs-actions";
import type { NotificationCategory, NotificationPrefs } from "@/lib/notification-prefs";

const CATEGORIES: { key: NotificationCategory; column: keyof NotificationPrefs; title: string; desc: string }[] = [
  {
    key: "interactions",
    column: "notify_interactions",
    title: "Direct interactions",
    desc: "Mentions, messages, reactions, comments, and connection requests.",
  },
  {
    key: "kalam",
    column: "notify_kalam",
    title: "Kalam opportunities",
    desc: "When someone posts an Ask you can help with, or an Offer you'd want.",
  },
  {
    key: "network",
    column: "notify_network",
    title: "Network effect",
    desc: "When someone you share an affiliation with joins Kaenmai.",
  },
];

export function NotificationPrefsToggles({ initial }: { initial: NotificationPrefs }) {
  const [prefs, setPrefs] = useState(initial);
  const [pendingKey, setPendingKey] = useState<NotificationCategory | null>(null);
  const [savedKey, setSavedKey] = useState<NotificationCategory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggle(cat: NotificationCategory, column: keyof NotificationPrefs) {
    const next = !prefs[column];
    setPrefs((p) => ({ ...p, [column]: next }));
    setError(null);
    setSavedKey(null);
    setPendingKey(cat);
    startTransition(async () => {
      const result = await updateNotificationPref(cat, next);
      if (result.error) {
        setPrefs((p) => ({ ...p, [column]: !next })); // revert
        setError(result.error);
        setPendingKey(null);
      } else {
        setPendingKey(null);
        setSavedKey(cat);
        setTimeout(() => setSavedKey((k) => (k === cat ? null : k)), 2000);
      }
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
      {CATEGORIES.map(({ key, column, title, desc }) => {
        const on = prefs[column];
        return (
          <label
            key={key}
            style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", cursor: pendingKey ? "wait" : "pointer" }}
          >
            <input
              type="checkbox"
              checked={on}
              onChange={() => toggle(key, column)}
              disabled={pendingKey !== null}
              style={{ accentColor: "var(--teal)", marginTop: "0.15rem", flexShrink: 0, width: 16, height: 16 }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: 0, display: "flex", alignItems: "center", gap: "0.5rem" }}>
                {title}
                {pendingKey === key && <span style={{ fontSize: "0.72rem", fontWeight: 500, color: "var(--text-muted)" }}>Saving…</span>}
                {savedKey === key && <span style={{ fontSize: "0.72rem", fontWeight: 500, color: "var(--teal)" }}>✓ Saved</span>}
              </p>
              <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: "0.1rem 0 0", lineHeight: 1.5 }}>{desc}</p>
            </div>
          </label>
        );
      })}
      <div style={{ height: "1rem" }}>
        {error && <span role="alert" style={{ fontSize: "0.78rem", color: "#dc2626" }}>{error}</span>}
      </div>
    </div>
  );
}

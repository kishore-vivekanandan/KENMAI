"use client";

import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import type { TopicItem } from "./topic-tag-suggestion";

export type TopicListRef = {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
};

type TopicCommand = { id: string; label: string; vattamSlug: string };

export const TopicList = forwardRef<
  TopicListRef,
  { items: TopicItem[]; command: (item: TopicCommand) => void }
>(function TopicList({ items, command }, ref) {
  const [selected, setSelected] = useState(0);

  useEffect(() => setSelected(0), [items]);

  const pick = (item: TopicItem) =>
    command({ id: item.vattamId, label: item.topic, vattamSlug: item.vattamSlug });

  useImperativeHandle(ref, () => ({
    onKeyDown({ event }) {
      if (event.key === "ArrowUp") { setSelected((s) => (s - 1 + items.length) % items.length); return true; }
      if (event.key === "ArrowDown") { setSelected((s) => (s + 1) % items.length); return true; }
      if (event.key === "Enter") {
        const item = items[selected];
        if (item) pick(item);
        return true;
      }
      return false;
    },
  }));

  if (items.length === 0) return null;

  return (
    <div style={{ background: "#fff", border: "1.5px solid rgba(0,0,0,0.10)", borderRadius: "10px", boxShadow: "0 8px 24px rgba(0,0,0,0.10)", overflow: "hidden", minWidth: 200, maxWidth: 300 }}>
      {items.map((item, i) => (
        <button
          // The same topic string can appear in two joined Vattams, so key on both.
          key={`${item.vattamId}:${item.topic}`}
          type="button"
          onClick={() => pick(item)}
          style={{ display: "flex", alignItems: "center", gap: "0.5rem", width: "100%", padding: "0.5rem 0.75rem", background: i === selected ? "var(--surface)" : "none", border: "none", cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}
        >
          <span style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--text-primary)" }}>##{item.topic}</span>
          <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginLeft: "auto" }}>
            {item.emoji ? `${item.emoji} ` : ""}{item.vattamName}
          </span>
        </button>
      ))}
    </div>
  );
});

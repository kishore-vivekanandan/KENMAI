"use client";

import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import type { VattamItem } from "./vattam-tag-suggestion";

export type VattamListRef = {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
};

export const VattamList = forwardRef<VattamListRef, { items: VattamItem[]; command: (item: { id: string; label: string }) => void }>(
  function VattamList({ items, command }, ref) {
    const [selected, setSelected] = useState(0);

    useEffect(() => setSelected(0), [items]);

    useImperativeHandle(ref, () => ({
      onKeyDown({ event }) {
        if (event.key === "ArrowUp") { setSelected((s) => (s - 1 + items.length) % items.length); return true; }
        if (event.key === "ArrowDown") { setSelected((s) => (s + 1) % items.length); return true; }
        if (event.key === "Enter") {
          const item = items[selected];
          if (item) command({ id: item.id, label: item.name });
          return true;
        }
        return false;
      },
    }));

    if (items.length === 0) return null;

    return (
      <div style={{ background: "#fff", border: "1.5px solid rgba(0,0,0,0.10)", borderRadius: "10px", boxShadow: "0 8px 24px rgba(0,0,0,0.10)", overflow: "hidden", minWidth: 180, maxWidth: 260 }}>
        {items.map((item, i) => (
          <button
            key={item.id}
            type="button"
            onClick={() => command({ id: item.id, label: item.name })}
            style={{ display: "flex", alignItems: "center", gap: "0.5rem", width: "100%", padding: "0.5rem 0.75rem", background: i === selected ? "var(--surface)" : "none", border: "none", cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}
          >
            {item.emoji && <span style={{ fontSize: "1rem" }}>{item.emoji}</span>}
            <span style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--text-primary)" }}>{item.name}</span>
          </button>
        ))}
      </div>
    );
  }
);

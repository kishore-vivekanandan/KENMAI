"use client";

import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import Image from "next/image";

export type MentionItem = { id: string; display_name: string; avatar_url: string | null };

export type MentionListRef = {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
};

export const MentionList = forwardRef<MentionListRef, { items: MentionItem[]; command: (item: { id: string; label: string }) => void }>(
  function MentionList({ items, command }, ref) {
    const [selected, setSelected] = useState(0);

    useEffect(() => setSelected(0), [items]);

    useImperativeHandle(ref, () => ({
      onKeyDown({ event }) {
        if (event.key === "ArrowUp") {
          setSelected((s) => (s - 1 + items.length) % items.length);
          return true;
        }
        if (event.key === "ArrowDown") {
          setSelected((s) => (s + 1) % items.length);
          return true;
        }
        if (event.key === "Enter") {
          const item = items[selected];
          if (item) command({ id: item.id, label: item.display_name });
          return true;
        }
        return false;
      },
    }));

    if (items.length === 0) return null;

    return (
      <div style={{
        background: "#fff",
        border: "1.5px solid rgba(0,0,0,0.10)",
        borderRadius: "10px",
        boxShadow: "0 8px 24px rgba(0,0,0,0.10)",
        overflow: "hidden",
        minWidth: 200,
        maxWidth: 280,
      }}>
        {items.map((item, i) => (
          <button
            key={item.id}
            type="button"
            onClick={() => command({ id: item.id, label: item.display_name })}
            style={{
              display: "flex", alignItems: "center", gap: "0.6rem",
              width: "100%", padding: "0.5rem 0.75rem",
              background: i === selected ? "var(--surface)" : "none",
              border: "none", cursor: "pointer", textAlign: "left",
              fontFamily: "inherit",
            }}
          >
            {item.avatar_url ? (
              <Image src={item.avatar_url} alt="" width={28} height={28} style={{ borderRadius: "999px", flexShrink: 0 }} />
            ) : (
              <span style={{ width: 28, height: 28, borderRadius: "999px", background: "var(--teal)", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "0.7rem", fontWeight: 700, flexShrink: 0 }}>
                {(item.display_name || "?").charAt(0).toUpperCase()}
              </span>
            )}
            <span style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {item.display_name}
            </span>
          </button>
        ))}
      </div>
    );
  }
);

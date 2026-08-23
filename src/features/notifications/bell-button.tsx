"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { markAllRead } from "./actions";
import { NotificationItem } from "./notification-item";
import type { Notification } from "@/lib/types/notifications";

function IconBell() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
  );
}

const POLL_INTERVAL = 20_000; // 20 seconds

export function BellButton({
  initialCount,
  initialNotifs,
  userId,
}: {
  initialCount: number;
  initialNotifs: Notification[];
  userId: string;
}) {
  const [count, setCount] = useState(initialCount);
  const [notifs, setNotifs] = useState<Notification[]>(initialNotifs);
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const panelRef = useRef<HTMLDivElement>(null);
  const prevCount = useRef(initialCount);

  // Poll for new notification count every 20s
  useEffect(() => {
    async function poll() {
      try {
        const res = await fetch("/api/notifications/count");
        if (!res.ok) return;
        const { unread } = await res.json();
        if (unread !== prevCount.current) {
          prevCount.current = unread;
          setCount(unread);
          // If count went up, fetch latest notifications to populate the panel
          if (unread > 0) {
            const supabase = createClient();
            const { data } = await supabase
              .from("notifications")
              .select("id, recipient_id, actor_id, type, entity_id, entity_type, read_at, created_at, actor:profiles!notifications_actor_id_fkey (display_name, avatar_url)")
              .eq("recipient_id", userId)
              .order("created_at", { ascending: false })
              .limit(30);
            if (data) setNotifs(data as unknown as Notification[]);
          }
        }
      } catch { /* non-fatal */ }
    }

    const id = setInterval(poll, POLL_INTERVAL);
    return () => clearInterval(id);
  }, [userId]);

  // Close panel on outside click
  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  function handleOpen() {
    setOpen((v) => !v);
    if (!open && count > 0) {
      setCount(0);
      prevCount.current = 0;
      startTransition(async () => { await markAllRead(); });
    }
  }

  return (
    <div style={{ position: "relative" }} ref={panelRef}>
      <button
        type="button"
        className="k-nav-icon-btn"
        onClick={handleOpen}
        aria-label={`Notifications${count > 0 ? ` (${count} unread)` : ""}`}
        title="Notifications"
      >
        <IconBell />
        {count > 0 && (
          <span className="k-badge">{count > 9 ? "9+" : count}</span>
        )}
      </button>

      {open && (
        <div className="k-panel">
          <div className="k-panel-header">
            <span>Notifications</span>
          </div>
          {notifs.length === 0 ? (
            <p style={{ padding: "1.5rem 1rem", fontSize: "0.85rem", color: "var(--text-muted)", textAlign: "center" }}>
              No notifications yet.
            </p>
          ) : (
            notifs.map((n) => <NotificationItem key={n.id} notif={n} />)
          )}
        </div>
      )}
    </div>
  );
}

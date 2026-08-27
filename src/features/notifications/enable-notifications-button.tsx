"use client";

import { useEffect, useState } from "react";

/**
 * "Enable notifications" toggle. Handles the full Web Push opt-in from a user
 * gesture: request permission → subscribe via the service worker with the VAPID
 * public key → persist the subscription server-side (POST /api/push/subscribe).
 *
 * Feature-detected end to end: renders nothing where push isn't supported
 * (older iOS, non-installed iOS, unsupported browsers). The browser talks only
 * to its own push service and to our own /api routes — never to supabase.co.
 */

// VAPID public keys are base64url; the PushManager needs a BufferSource.
function urlBase64ToUint8Array(base64: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

type Status = "unsupported" | "default" | "granted" | "denied" | "busy";

export function EnableNotificationsButton() {
  const [status, setStatus] = useState<Status>("busy");

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setStatus("unsupported");
      return;
    }
    setStatus(Notification.permission as Status);
  }, []);

  async function enable() {
    setStatus("busy");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission as Status);
        return;
      }

      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        setStatus("default");
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      setStatus(res.ok ? "granted" : "default");
    } catch {
      setStatus("default");
    }
  }

  if (status === "unsupported" || status === "granted") return null;

  if (status === "denied") {
    return (
      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: 0 }}>
        Notifications are blocked. Enable them in your browser settings to get
        alerts when someone messages or mentions you.
      </p>
    );
  }

  return (
    <button
      type="button"
      className="k-btn-outline"
      onClick={enable}
      disabled={status === "busy"}
      style={{ fontSize: "0.8rem" }}
    >
      {status === "busy" ? "…" : "Enable notifications"}
    </button>
  );
}

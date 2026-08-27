"use client";

import { useEffect, useState } from "react";

/**
 * Notifications control for the current device. Handles the full Web Push
 * opt-in from a user gesture (request permission → subscribe via the service
 * worker → persist server-side via POST /api/push/subscribe) and the reverse
 * opt-out (unsubscribe from the push service → DELETE the server record via
 * POST /api/push/unsubscribe).
 *
 * Feature-detected end to end: renders a not-supported note where push isn't
 * available (older iOS, non-installed iOS, unsupported browsers). The browser
 * talks only to its own push service and to our own /api routes — never to
 * supabase.co.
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

// checking      — determining current state on mount
// unsupported   — this browser/context can't do push
// prompt        — permission not yet decided; show the enable button
// busy          — enable in progress
// subscribed    — permission granted AND a subscription exists on this device
// disabling     — turn-off in progress
// denied        — permission was denied in the browser
// blocked       — the browser's push service refused (e.g. Brave blocks FCM)
// error         — our server save failed; let the user retry
type Status =
  | "checking"
  | "unsupported"
  | "prompt"
  | "busy"
  | "subscribed"
  | "disabling"
  | "denied"
  | "blocked"
  | "error";

export function EnableNotificationsButton() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    async function detect() {
      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        setStatus("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        setStatus("denied");
        return;
      }
      if (Notification.permission === "granted") {
        // Granted at the browser level — but is this device actually
        // subscribed? (Permission can be granted while the subscription was
        // never created or was cleared.)
        try {
          const registration = await navigator.serviceWorker.ready;
          const existing = await registration.pushManager.getSubscription();
          setStatus(existing ? "subscribed" : "prompt");
        } catch {
          setStatus("prompt");
        }
        return;
      }
      setStatus("prompt");
    }
    detect();
  }, []);

  async function enable() {
    setStatus("busy");

    // 1. Permission prompt.
    let permission: NotificationPermission;
    try {
      permission = await Notification.requestPermission();
    } catch {
      setStatus("error");
      return;
    }
    if (permission === "denied") {
      setStatus("denied");
      return;
    }
    if (permission !== "granted") {
      setStatus("prompt");
      return;
    }

    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!publicKey) {
      setStatus("error");
      return;
    }

    // 2. Subscribe via the browser's push service. A rejection here usually
    //    means the browser blocks the push service (e.g. Brave disables
    //    Google's FCM by default) rather than a bug in our app.
    let subscription: PushSubscription;
    try {
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));
    } catch {
      setStatus("blocked");
      return;
    }

    // 3. Persist server-side. A failure here is a genuine "try again".
    try {
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      setStatus(res.ok ? "subscribed" : "error");
    } catch {
      setStatus("error");
    }
  }

  async function disable() {
    setStatus("disabling");
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();

      // Remove the server-side record first (so we still have the endpoint),
      // then unsubscribe from the browser's push service.
      if (subscription) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }
      // Browser permission stays "granted" — the user can re-enable without a
      // fresh permission prompt.
      setStatus("prompt");
    } catch {
      setStatus("error");
    }
  }

  if (status === "checking") return null;

  if (status === "unsupported") {
    return (
      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: 0 }}>
        Push notifications aren&apos;t supported here. On iPhone, add Kaenmai to
        your home screen first, then open it from there to enable them.
      </p>
    );
  }

  if (status === "subscribed" || status === "disabling") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", alignItems: "flex-start" }}>
        <p style={{ fontSize: "0.82rem", color: "var(--teal)", margin: 0, fontWeight: 600 }}>
          ✓ Notifications are on for this device.
        </p>
        <button
          type="button"
          className="k-btn-ghost"
          onClick={disable}
          disabled={status === "disabling"}
          style={{ fontSize: "0.78rem" }}
        >
          {status === "disabling" ? "Turning off…" : "Turn off notifications"}
        </button>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: 0 }}>
        Notifications are blocked. Enable them in your browser or iOS settings to
        get alerts when someone messages or mentions you.
      </p>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", alignItems: "flex-start" }}>
      <button
        type="button"
        className="k-btn-outline"
        onClick={enable}
        disabled={status === "busy"}
        style={{ fontSize: "0.8rem" }}
      >
        {status === "busy" ? "Enabling…" : "Enable notifications"}
      </button>
      {status === "blocked" && (
        <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: 0, lineHeight: 1.5 }}>
          This browser has push messaging turned off, so notifications can&apos;t be
          enabled here. Brave disables it by default (Settings → Privacy → &ldquo;Use
          Google services for push messaging&rdquo;). Notifications work in Chrome, Edge,
          or on your phone.
        </p>
      )}
      {status === "error" && (
        <p style={{ fontSize: "0.78rem", color: "var(--danger, #b42318)", margin: 0 }}>
          Something went wrong. Please try again.
        </p>
      )}
    </div>
  );
}

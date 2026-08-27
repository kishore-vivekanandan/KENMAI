import "server-only";
import webpush from "web-push";
import { createClient } from "@/lib/supabase/server";

/**
 * Web Push send helper. Configures VAPID once, sends a payload to every device
 * a user has subscribed, and prunes dead subscriptions (the push service
 * returns 404/410 when an endpoint no longer exists — e.g. the app was
 * uninstalled). Best-effort: a send failure never throws to the caller, so a
 * push problem can never break the request that triggered it.
 */

export type PushPayload = {
  title: string;
  body: string;
  url: string;
  /** Unread count for the app-icon badge (Layer 3). Optional. */
  badge?: number;
};

let vapidConfigured = false;

/** Configure VAPID lazily; returns false if keys are absent (push disabled). */
function ensureVapid(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

type SubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

/**
 * Sends a push to all of a user's devices. Silently does nothing if VAPID is
 * unconfigured or the user has no subscriptions. Prunes dead endpoints.
 */
export async function sendPushToUser(
  profileId: string,
  payload: PushPayload,
): Promise<void> {
  if (!ensureVapid()) return;

  const supabase = createClient();
  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("profile_id", profileId);

  if (!subs || subs.length === 0) return;

  const body = JSON.stringify(payload);
  const deadIds: string[] = [];

  await Promise.all(
    (subs as SubscriptionRow[]).map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          body,
        );
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        // 404/410 mean the subscription is permanently gone — prune it.
        if (statusCode === 404 || statusCode === 410) {
          deadIds.push(sub.id);
        }
        // Other errors (transient network, push-service 5xx) are swallowed:
        // the next notification will retry naturally.
      }
    }),
  );

  if (deadIds.length > 0) {
    await supabase.from("push_subscriptions").delete().in("id", deadIds);
  }
}

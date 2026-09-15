import type { NotificationType } from "@/lib/types/notifications";

/**
 * Notification preference categories (see Profile → Privacy & data). Three
 * curated buckets that map to how users actually think, each toggled by one
 * boolean column on profiles. Enforced at delivery (bell + push), not creation.
 */
export type NotificationCategory = "interactions" | "kalam" | "network";

/** Which pref category each notification type belongs to. Exhaustive. */
export const CATEGORY_OF: Record<NotificationType, NotificationCategory> = {
  follow: "interactions",
  connection_request: "interactions",
  connection_accepted: "interactions",
  post_reaction: "interactions",
  post_comment: "interactions",
  direct_message: "interactions",
  post_mention: "interactions",
  kalam_match: "kalam",
  affiliation_joined: "network",
  affiliation_vouched: "interactions",
  content_removed: "interactions",
  account_suspended: "interactions",
};

/** The profiles boolean column backing each category. */
export const PREF_COLUMN: Record<NotificationCategory, string> = {
  interactions: "notify_interactions",
  kalam: "notify_kalam",
  network: "notify_network",
};

export type NotificationPrefs = {
  notify_interactions: boolean;
  notify_kalam: boolean;
  notify_network: boolean;
};

const DEFAULT_PREFS: NotificationPrefs = {
  notify_interactions: true,
  notify_kalam: true,
  notify_network: true,
};

/** Returns the notification types the user has muted (category pref = false). */
export function mutedTypes(prefs: Partial<NotificationPrefs> | null | undefined): NotificationType[] {
  const p = { ...DEFAULT_PREFS, ...(prefs ?? {}) };
  return (Object.keys(CATEGORY_OF) as NotificationType[]).filter(
    (type) => p[PREF_COLUMN[CATEGORY_OF[type]] as keyof NotificationPrefs] === false,
  );
}

/** True if this notification type is allowed under the given prefs. */
export function isTypeAllowed(
  type: NotificationType,
  prefs: Partial<NotificationPrefs> | null | undefined,
): boolean {
  const p = { ...DEFAULT_PREFS, ...(prefs ?? {}) };
  return p[PREF_COLUMN[CATEGORY_OF[type]] as keyof NotificationPrefs] !== false;
}

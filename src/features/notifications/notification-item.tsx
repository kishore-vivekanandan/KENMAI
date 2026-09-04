import Image from "next/image";
import Link from "next/link";
import { timeAgo } from "@/lib/time";
import type { Notification, NotificationType } from "@/lib/types/notifications";
import { PresenceDot } from "@/features/profiles/presence-dot";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";

const NOTIF_LABELS: Record<NotificationType, (name: string) => string> = {
  follow:               (n) => `${n} started following you`,
  connection_request:   (n) => `${n} sent you a connection request`,
  connection_accepted:  (n) => `${n} accepted your connection request`,
  post_reaction:        (n) => `${n} reacted to your post`,
  post_comment:         (n) => `${n} commented on your post`,
  direct_message:       (n) => `${n} sent you a message`,
  post_mention:         (n) => `${n} mentioned you in a post`,
  kalam_match:          (n) => `${n} posted something you can help with`,
  affiliation_joined:   (n) => `${n}, who you share an affiliation with, just joined Kaenmai`,
  affiliation_vouched:  (n) => `${n} confirmed a shared affiliation with you`,
};

const NOTIF_HREF: Record<NotificationType, (entityId: string | null) => string> = {
  follow:               ()  => "/connections",
  connection_request:   ()  => "/connections",
  connection_accepted:  ()  => "/connections",
  post_reaction:        (id) => id ? `/feed/${id}` : "/feed",
  post_comment:         (id) => id ? `/feed/${id}` : "/feed",
  direct_message:       ()  => "/messages",
  post_mention:         (id) => id ? `/feed/${id}` : "/feed",
  kalam_match:          (id) => id ? `/feed/${id}` : "/feed",
  // Fallback only — getNotifications sets href to /people/{actor} server-side.
  affiliation_joined:   ()  => "/discovery",
  // A confirmation lands on your own profile, where the affiliation now shows
  // "confirmed". getNotifications overrides href to /profile server-side.
  affiliation_vouched:  ()  => "/profile",
};

export function NotificationItem({ notif }: { notif: Notification }) {
  const name = notif.actor?.display_name ?? "Someone";
  const label = NOTIF_LABELS[notif.type]?.(name) ?? `${name} interacted with you`;
  // Prefer the server-resolved href (handles comment ids → post). Fall back to
  // the per-type builder for any caller that didn't resolve it.
  const href = notif.href ?? NOTIF_HREF[notif.type]?.(notif.entity_id) ?? "/";
  const isUnread = !notif.read_at;

  return (
    <Link href={href} className={`k-notif-item${isUnread ? " unread" : ""}`}>
      <span className="k-avatar-wrap">
        {notif.actor?.avatar_url ? (
          <Image
            src={notif.actor.avatar_url}
            alt=""
            width={36}
            height={36}
            style={{ borderRadius: "999px", flexShrink: 0 }}
          />
        ) : (
          <div className="k-avatar-fallback" style={{ width: 36, height: 36, fontSize: "0.85rem", flexShrink: 0 }}>
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <PresenceDot state={notif.actor_presence ?? null} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: "0.82rem", color: "var(--text-primary)", margin: 0, lineHeight: 1.45 }}>
          {label}<VerifiedBadge verified={notif.actor?.is_verified ?? false} />
        </p>
        <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: "0.2rem 0 0" }}>
          {timeAgo(notif.created_at)}
        </p>
      </div>
      {isUnread && (
        <span style={{
          width: 7, height: 7, borderRadius: "999px",
          background: "var(--teal)", flexShrink: 0, marginTop: 4,
        }} />
      )}
    </Link>
  );
}

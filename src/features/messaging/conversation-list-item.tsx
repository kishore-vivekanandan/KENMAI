import Image from "next/image";
import Link from "next/link";
import { timeAgo } from "@/lib/time";
import type { Conversation } from "@/lib/types/messages";
import { PresenceDot } from "@/features/profiles/presence-dot";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";

export function ConversationListItem({
  conv,
  active,
  onClick,
}: {
  conv: Conversation;
  active?: boolean;
  onClick?: () => void;
}) {
  const name = conv.other.display_name ?? "Someone";
  const content = (
    <div className={`k-conv-item${active ? " active" : ""}`}>
      <span className="k-avatar-wrap">
        {conv.other.avatar_url ? (
          <Image src={conv.other.avatar_url} alt="" width={40} height={40} style={{ borderRadius: "999px", flexShrink: 0 }} />
        ) : (
          <div className="k-avatar-fallback" style={{ width: 40, height: 40, fontSize: "0.95rem", flexShrink: 0 }}>
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <PresenceDot state={conv.other_presence} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "0.5rem" }}>
          <span style={{ fontWeight: conv.has_unread ? 700 : 600, fontSize: "0.88rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {name}<VerifiedBadge verified={conv.other.is_verified} />
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexShrink: 0 }}>
            {conv.last_message_at && (
              <span style={{ fontSize: "0.68rem", color: conv.has_unread ? "var(--teal)" : "var(--text-muted)" }}>
                {timeAgo(conv.last_message_at)}
              </span>
            )}
            {conv.has_unread && (
              <span style={{ width: 7, height: 7, borderRadius: "999px", background: "var(--teal)", flexShrink: 0, display: "inline-block" }} aria-label="Unread" />
            )}
          </div>
        </div>
        {conv.last_message_body && (
          <p style={{ fontSize: "0.78rem", color: conv.has_unread ? "var(--text-primary)" : "var(--text-secondary)", fontWeight: conv.has_unread ? 500 : 400, margin: "0.1rem 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {conv.last_message_body}
          </p>
        )}
      </div>
    </div>
  );

  if (onClick) {
    return <div onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onClick()}>{content}</div>;
  }

  return <Link href={`/messages/${conv.id}`} style={{ textDecoration: "none", display: "block" }}>{content}</Link>;
}

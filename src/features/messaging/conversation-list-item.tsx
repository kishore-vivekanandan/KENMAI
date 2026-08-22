import Image from "next/image";
import Link from "next/link";
import { timeAgo } from "@/lib/time";
import type { Conversation } from "@/lib/types/messages";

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
    <div style={{
      display: "flex", alignItems: "center", gap: "0.75rem",
      padding: "0.85rem 1rem", cursor: "pointer",
      background: active ? "var(--teal-dim)" : "transparent",
      borderLeft: active ? "3px solid var(--teal)" : "3px solid transparent",
      transition: "background 0.1s",
    }}
    onMouseOver={(e) => { if (!active) (e.currentTarget as HTMLDivElement).style.background = "var(--surface)"; }}
    onMouseOut={(e) => { if (!active) (e.currentTarget as HTMLDivElement).style.background = "transparent"; }}
    >
      {conv.other.avatar_url ? (
        <Image src={conv.other.avatar_url} alt="" width={40} height={40} style={{ borderRadius: "999px", flexShrink: 0 }} />
      ) : (
        <div className="k-avatar-fallback" style={{ width: 40, height: 40, fontSize: "0.95rem", flexShrink: 0 }}>
          {name.charAt(0).toUpperCase()}
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "0.5rem" }}>
          <span style={{ fontWeight: 600, fontSize: "0.88rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {name}
          </span>
          {conv.last_message_at && (
            <span style={{ fontSize: "0.68rem", color: "var(--text-muted)", flexShrink: 0 }}>
              {timeAgo(conv.last_message_at)}
            </span>
          )}
        </div>
        {conv.last_message_body && (
          <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: "0.1rem 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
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

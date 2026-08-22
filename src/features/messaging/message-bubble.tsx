import { timeAgo } from "@/lib/time";
import type { Message } from "@/lib/types/messages";

export function MessageBubble({
  message,
  currentUserId,
}: {
  message: Message;
  currentUserId: string;
}) {
  const isMine = message.sender_id === currentUserId;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start" }}>
      <div className={`k-msg-bubble${isMine ? " mine" : " theirs"}`}>
        {message.body}
      </div>
      <span style={{ fontSize: "0.65rem", color: "var(--text-muted)", marginTop: "0.2rem", padding: "0 0.25rem" }}>
        {timeAgo(message.created_at)}
      </span>
    </div>
  );
}

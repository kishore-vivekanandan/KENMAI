import type { Conversation } from "@/lib/types/messages";
import { ConversationListItem } from "./conversation-list-item";

export function ConversationList({
  conversations,
  activeId,
  onSelect,
}: {
  conversations: Conversation[];
  activeId?: string;
  onSelect?: (conv: Conversation) => void;
}) {
  if (conversations.length === 0) {
    return (
      <div className="k-empty">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
        </svg>
        <p>No conversations yet. Message someone you&rsquo;re connected with.</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {conversations.map((conv) => (
        <ConversationListItem
          key={conv.id}
          conv={conv}
          active={conv.id === activeId}
          onClick={onSelect ? () => onSelect(conv) : undefined}
        />
      ))}
    </div>
  );
}

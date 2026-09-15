export type NotificationType =
  | "follow"
  | "connection_request"
  | "connection_accepted"
  | "post_reaction"
  | "post_comment"
  | "direct_message"
  | "post_mention"
  | "kalam_match"
  | "affiliation_joined"
  | "affiliation_vouched"
  | "content_removed"
  | "account_suspended";

export type Notification = {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  type: NotificationType;
  entity_id: string | null;
  entity_type: "post" | "comment" | "connection_request" | "message" | null;
  read_at: string | null;
  created_at: string;
  // Resolved server-side target link (e.g. comment ids resolved to their post).
  // Optional so older callers/tests without it still type-check.
  href?: string;
  // The actor's presence, resolved server-side for this recipient. Optional so
  // older callers/tests without it still type-check.
  actor_presence?: import("@/lib/presence").PresenceState | null;
  actor: {
    display_name: string | null;
    avatar_url: string | null;
    is_verified?: boolean;
  } | null;
};

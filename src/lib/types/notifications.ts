export type NotificationType =
  | "follow"
  | "connection_request"
  | "connection_accepted"
  | "post_reaction"
  | "post_comment"
  | "direct_message"
  | "post_mention"
  | "kalam_match"
  | "affiliation_joined";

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
  actor: {
    display_name: string | null;
    avatar_url: string | null;
  } | null;
};

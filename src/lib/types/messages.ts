export type Conversation = {
  id: string;
  participant_a: string;
  participant_b: string;
  last_message_at: string | null;
  created_at: string;
  other: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    headline: string | null;
    last_active_at: string | null;
    presence_enabled: boolean;
    is_verified: boolean;
  };
  last_message_body: string | null;
  has_unread: boolean;
  /** The other participant's presence, resolved server-side for this viewer. */
  other_presence: import("@/lib/presence").PresenceState | null;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

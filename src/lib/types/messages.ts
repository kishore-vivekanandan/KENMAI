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
  };
  last_message_body: string | null;
  has_unread: boolean;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

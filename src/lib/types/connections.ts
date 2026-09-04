export type ConnectionStatus = "pending" | "accepted" | "declined";

export type ConnectionRequest = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: ConnectionStatus;
  note: string | null;
  created_at: string;
  responded_at: string | null;
};

/** The current viewer's relationship toward some target profile. */
export type Relationship = {
  isFollowing: boolean;
  connection:
    | {
        id: string;
        status: ConnectionStatus;
        // "outgoing" = current user sent it; "incoming" = they sent it to us.
        direction: "outgoing" | "incoming";
        note: string | null;
      }
    | null;
};

/** A connection paired with the other person's public profile fields. */
export type ConnectionPerson = {
  profile_id: string;
  display_name: string | null;
  headline: string | null;
  avatar_url: string | null;
  last_active_at: string | null;
  presence_enabled: boolean;
  is_verified: boolean;
};

/** An incoming pending request paired with the requester's profile. */
export type IncomingRequest = {
  id: string;
  note: string | null;
  created_at: string;
  requester: ConnectionPerson;
};

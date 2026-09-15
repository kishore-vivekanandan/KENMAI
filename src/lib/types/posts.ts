export const REACTION_KINDS = [
  { kind: "like", emoji: "👍", label: "Like" },
  { kind: "celebrate", emoji: "🎉", label: "Celebrate" },
  { kind: "insightful", emoji: "💡", label: "Insightful" },
  { kind: "support", emoji: "🤝", label: "Support" },
] as const;

export type ReactionKind = (typeof REACTION_KINDS)[number]["kind"];

export type VattamTag = {
  id: string;
  name: string;
  emoji: string;
  slug: string;
};

/** A row from the feed() RPC. */
export type FeedItem = {
  id: string;
  author_id: string;
  author_name: string | null;
  author_avatar: string | null;
  body: string;
  intent: "ask" | "offer" | "share" | null;
  created_at: string;
  comment_count: number;
  reaction_count: number;
  my_reaction: ReactionKind | null;
  vattam_tags: VattamTag[];
  author_is_verified: boolean;
  // Present only on the author's own views; other viewers never receive removed posts.
  removed_at?: string | null;
  removed_reason?: string | null;
};

export type Comment = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  created_at: string;
  author: {
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    is_verified: boolean;
  } | null;
  // Present only on the author's own view; other viewers never receive removed comments.
  removed_at?: string | null;
  removed_reason?: string | null;
};

/** Count of reactions of each kind on a post. */
export type ReactionSummary = Partial<Record<ReactionKind, number>>;

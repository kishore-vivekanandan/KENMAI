export const REACTION_KINDS = [
  { kind: "like", emoji: "👍", label: "Like" },
  { kind: "celebrate", emoji: "🎉", label: "Celebrate" },
  { kind: "insightful", emoji: "💡", label: "Insightful" },
  { kind: "support", emoji: "🤝", label: "Support" },
] as const;

export type ReactionKind = (typeof REACTION_KINDS)[number]["kind"];

/** A row from the feed() RPC. */
export type FeedItem = {
  id: string;
  author_id: string;
  author_name: string | null;
  author_avatar: string | null;
  body: string;
  created_at: string;
  comment_count: number;
  reaction_count: number;
  my_reaction: ReactionKind | null;
  vattam_id: string | null;
  vattam_name: string | null;
  vattam_emoji: string | null;
  vattam_slug: string | null;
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
  } | null;
};

/** Count of reactions of each kind on a post. */
export type ReactionSummary = Partial<Record<ReactionKind, number>>;

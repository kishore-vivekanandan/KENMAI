export type AvailabilityKind = 'questions' | 'mentorship' | 'coffee_chat';

export type Vattam = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  emoji: string | null;
  disclaimer: string | null;
  topics: string[];
  created_at: string;
};

export type VattamMember = {
  id: string;
  profile_id: string;
  vattam_id: string;
  can_help_with: string[];
  availability: AvailabilityKind[];
  here_to_learn: boolean;
  want_to_learn: string;
  joined_at: string;
};

/** Return shape of the vattam_people() RPC */
export type VattamPerson = {
  profile_id: string;
  display_name: string | null;
  headline: string | null;
  avatar_url: string | null;
  shared_count: number;
  shared_org_names: string[];
  shared_vattam_names: string[];
  shared_vouches: number; // counted vouches on the shared affiliations (ranking signal)
  can_help_with: string[];
  availability: AvailabilityKind[];
  here_to_learn: boolean;
  want_to_learn: string;
  last_active_at: string | null;
  presence_enabled: boolean;
  is_verified: boolean;
};

/** Vattam annotated with its member count, used on the browser page */
export type VattamWithCount = Vattam & { member_count: number };

export type PostIntent = 'ask' | 'offer' | 'share';

/** Return shape of the vattam_feed() RPC — the Kalam surface. */
export type KalamPost = {
  id: string;
  author_id: string;
  author_name: string | null;
  author_avatar: string | null;
  body: string;
  intent: PostIntent | null;
  created_at: string;
  comment_count: number;
  reaction_count: number;
  my_reaction: string | null;
  author_shared_org_names: string[];
  match_score: number;
  author_is_verified: boolean;
};

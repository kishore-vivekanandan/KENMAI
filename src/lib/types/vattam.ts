export type AvailabilityKind = 'questions' | 'mentorship' | 'coffee_chat';

export type Vattam = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  emoji: string | null;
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
  can_help_with: string[];
  availability: AvailabilityKind[];
  here_to_learn: boolean;
  want_to_learn: string;
};

/** Vattam annotated with its member count, used on the browser page */
export type VattamWithCount = Vattam & { member_count: number };

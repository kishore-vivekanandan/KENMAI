/** A person who shares at least one organization with the current user. */
export type SharedPerson = {
  profile_id: string;
  display_name: string | null;
  headline: string | null;
  avatar_url: string | null;
  shared_count: number;
  shared_org_names: string[];
  shared_vouches: number; // counted vouches on the shared affiliations (ranking signal)
  last_active_at: string | null;
  presence_enabled: boolean;
  is_verified: boolean;
  matching_skills: string[]; // this person's skills that matched the current user's interests
  shared_vattam_names: string[]; // Vattams both belong to (ranking + display)
  matching_topics: string[]; // current user's interests that overlap this person's want_to_learn
  value_score: number; // combined ranking score
};

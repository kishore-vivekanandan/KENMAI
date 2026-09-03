/** A person who shares at least one organization with the current user. */
export type SharedPerson = {
  profile_id: string;
  display_name: string | null;
  headline: string | null;
  avatar_url: string | null;
  shared_count: number;
  shared_org_names: string[];
  last_active_at: string | null;
  presence_enabled: boolean;
};

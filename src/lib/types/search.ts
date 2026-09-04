import type { OrganizationKind } from "./affiliations";
import type { ReactionKind } from "./posts";

export type SearchPeopleResult = {
  profile_id: string;
  display_name: string | null;
  headline: string | null;
  avatar_url: string | null;
  shared_count: number;
  shared_org_names: string[];
  last_active_at: string | null;
  presence_enabled: boolean;
  is_verified: boolean;
};

export const PEOPLE_SORT_OPTIONS = ["shared", "recent", "alpha"] as const;
export type PeopleSortOption = (typeof PEOPLE_SORT_OPTIONS)[number];

export type SearchPostResult = {
  id: string;
  author_id: string;
  author_name: string | null;
  author_avatar: string | null;
  body: string;
  created_at: string;
  comment_count: number;
  reaction_count: number;
  my_reaction: ReactionKind | null;
  relevance_tier: 1 | 2 | 3;
  author_is_verified: boolean;
};

export type SearchOrgResult = {
  organization_id: string;
  organization_name: string;
  organization_kind: OrganizationKind;
  member_count: number;
};

export type SearchOrgMember = {
  profile_id: string;
  display_name: string | null;
  headline: string | null;
  avatar_url: string | null;
};

export type SearchVattamResult = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  emoji: string | null;
  member_count: number;
};

export type SearchResults = {
  people: SearchPeopleResult[];
  posts: SearchPostResult[];
  orgs: SearchOrgResult[];
  vattams: SearchVattamResult[];
};

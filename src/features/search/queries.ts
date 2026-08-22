import "server-only";
import { createClient } from "@/lib/supabase/server";
import type {
  SearchPeopleResult,
  SearchPostResult,
  SearchOrgResult,
  SearchOrgMember,
  SearchResults,
  PeopleSortOption,
} from "@/lib/types/search";
import type { OrganizationKind } from "@/lib/types/affiliations";

export async function searchPeople(
  query: string,
  sort: PeopleSortOption = "shared",
  orgType: OrganizationKind | null = null,
  orgName: string | null = null,
): Promise<SearchPeopleResult[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_people", {
    p_query: query,
    p_sort: sort,
    p_org_type: orgType,
    p_org_name: orgName,
  });
  if (error) return [];
  return (data ?? []) as SearchPeopleResult[];
}

export async function searchPosts(query: string): Promise<SearchPostResult[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_posts", { p_query: query });
  if (error) return [];
  return (data ?? []) as SearchPostResult[];
}

export async function searchOrgs(query: string): Promise<SearchOrgResult[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_orgs", { p_query: query });
  if (error) return [];
  return (data ?? []) as SearchOrgResult[];
}

export async function searchOrgMembers(
  orgId: string,
  limit = 10,
  offset = 0,
): Promise<SearchOrgMember[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_org_members", {
    p_org_id: orgId,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) return [];
  return (data ?? []) as SearchOrgMember[];
}

export async function searchAll(
  query: string,
  sort: PeopleSortOption = "shared",
  orgType: OrganizationKind | null = null,
  orgName: string | null = null,
): Promise<SearchResults> {
  if (!query.trim()) return { people: [], posts: [], orgs: [] };
  const [people, posts, orgs] = await Promise.all([
    searchPeople(query, sort, orgType, orgName),
    searchPosts(query),
    searchOrgs(query),
  ]);
  return { people, posts, orgs };
}

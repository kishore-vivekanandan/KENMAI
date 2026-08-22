import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { SearchPeopleResult, SearchPostResult, SearchOrgResult, SearchOrgMember, SearchResults, PeopleSortOption } from "@/lib/types/search";
import type { OrganizationKind } from "@/lib/types/affiliations";

export async function searchPeople(userId: string, query: string, sort: PeopleSortOption = "shared", orgType: OrganizationKind | null = null, orgName: string | null = null): Promise<SearchPeopleResult[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("search_people", { p_user_id: userId, p_query: query, p_sort: sort, p_org_type: orgType, p_org_name: orgName });
  if (error) return [];
  return (data ?? []) as SearchPeopleResult[];
}

export async function searchPosts(userId: string, query: string): Promise<SearchPostResult[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("search_posts", { p_user_id: userId, p_query: query });
  if (error) return [];
  return (data ?? []) as SearchPostResult[];
}

export async function searchOrgs(userId: string, query: string): Promise<SearchOrgResult[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("search_orgs", { p_user_id: userId, p_query: query });
  if (error) return [];
  return (data ?? []) as SearchOrgResult[];
}

export async function searchOrgMembers(userId: string, orgId: string, limit = 10, offset = 0): Promise<SearchOrgMember[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("search_org_members", { p_user_id: userId, p_org_id: orgId, p_limit: limit, p_offset: offset });
  if (error) return [];
  return (data ?? []) as SearchOrgMember[];
}

export async function searchAll(query: string, sort: PeopleSortOption = "shared", orgType: OrganizationKind | null = null, orgName: string | null = null, userId: string): Promise<SearchResults> {
  if (!query.trim()) return { people: [], posts: [], orgs: [] };
  const [people, posts, orgs] = await Promise.all([
    searchPeople(userId, query, sort, orgType, orgName),
    searchPosts(userId, query),
    searchOrgs(userId, query),
  ]);
  return { people, posts, orgs };
}

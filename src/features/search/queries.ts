import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { SearchPeopleResult, SearchPostResult, SearchOrgResult, SearchOrgMember, SearchVattamResult, SearchResults, PeopleSortOption } from "@/lib/types/search";
import type { OrganizationKind } from "@/lib/types/affiliations";

export async function searchPeople(userId: string, query: string, sort: PeopleSortOption = "shared", orgType: OrganizationKind | null = null, orgName: string | null = null): Promise<SearchPeopleResult[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("search_people", { p_user_id: userId, p_query: query, p_sort: sort, p_org_type: orgType ?? undefined, p_org_name: orgName ?? undefined });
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

export async function searchVattams(query: string): Promise<SearchVattamResult[]> {
  const supabase = createClient();
  const q = query.trim();
  const { data, error } = await supabase
    .from("vattams")
    .select("id, name, slug, description, emoji")
    .ilike("name", `%${q}%`)
    .order("name")
    .limit(20);
  if (error) return [];

  // Fetch member counts for matched vattams
  const ids = (data ?? []).map((v) => v.id);
  if (ids.length === 0) return [];

  const { data: counts } = await supabase
    .from("vattam_members")
    .select("vattam_id")
    .in("vattam_id", ids);

  const countMap = new Map<string, number>();
  for (const row of counts ?? []) {
    countMap.set(row.vattam_id, (countMap.get(row.vattam_id) ?? 0) + 1);
  }

  return (data ?? []).map((v) => ({
    id: v.id,
    name: v.name,
    slug: v.slug,
    description: v.description,
    emoji: v.emoji,
    member_count: countMap.get(v.id) ?? 0,
  })) as SearchVattamResult[];
}

export async function searchOrgMembers(userId: string, orgId: string, limit = 10, offset = 0): Promise<SearchOrgMember[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("search_org_members", { p_user_id: userId, p_org_id: orgId, p_limit: limit, p_offset: offset });
  if (error) return [];
  return (data ?? []) as SearchOrgMember[];
}

export async function searchAll(query: string, sort: PeopleSortOption = "shared", orgType: OrganizationKind | null = null, orgName: string | null = null, userId: string): Promise<SearchResults> {
  if (!query.trim()) return { people: [], posts: [], orgs: [], vattams: [] };
  const [people, posts, orgs, vattams] = await Promise.all([
    searchPeople(userId, query, sort, orgType, orgName),
    searchPosts(userId, query),
    searchOrgs(userId, query),
    searchVattams(query),
  ]);
  return { people, posts, orgs, vattams };
}

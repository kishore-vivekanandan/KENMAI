import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

type TableName = keyof Database["public"]["Tables"];

/**
 * Product metrics for the admin dashboard, computed ENTIRELY from data already
 * stored (profiles, affiliations, posts, vattam_members, connections, …).
 *
 * No new tracking, no events table, no cookies, no per-user analytics — it just
 * counts rows the app already keeps, in aggregate. Because it introduces no new
 * data collection and exposes only counts (never individuals), it carries no
 * additional compliance surface.
 *
 * NOTE ON WHAT THIS CANNOT MEASURE: retention ("did this user return on day 2")
 * and per-user funnels inherently require following an individual over time,
 * which the no-user-tracking posture rules out. These metrics measure adoption
 * and volume/trend, not per-user behaviour.
 */

export type ProductMetrics = {
  totalUsers: number;
  usersWithAffiliation: number;
  usersWhoPosted: number;
  usersInAVattam: number;
  totalAffiliations: number;
  totalConnections: number;
  totalFollows: number;
  postsThisWeek: number;
  kalamPostsThisWeek: number;
  messagesThisWeek: number;
  newUsersThisWeek: number;
  topVattams: { name: string; members: number }[];
};

const WEEK_AGO = () => new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

/** Total row count of a table (head-only, no rows fetched). */
async function count(supabase: ReturnType<typeof createClient>, table: TableName): Promise<number> {
  const { count } = await supabase.from(table).select("*", { count: "exact", head: true });
  return count ?? 0;
}

export async function getProductMetrics(): Promise<ProductMetrics> {
  const supabase = createClient();
  const weekAgo = WEEK_AGO();

  const [
    totalUsers,
    usersWithAffiliation,
    usersWhoPosted,
    usersInAVattam,
    totalAffiliations,
    totalConnections,
    totalFollows,
    postsThisWeek,
    kalamPostsThisWeek,
    messagesThisWeek,
    newUsersThisWeek,
    topVattams,
  ] = await Promise.all([
    count(supabase, "profiles"),
    // distinct users with >=1 affiliation
    supabase.from("affiliations").select("profile_id").then((r) => new Set((r.data ?? []).map((x) => x.profile_id)).size),
    supabase.from("posts").select("author_id").then((r) => new Set((r.data ?? []).map((x) => x.author_id)).size),
    supabase.from("vattam_members").select("profile_id").then((r) => new Set((r.data ?? []).map((x) => x.profile_id)).size),
    count(supabase, "affiliations"),
    supabase.from("connection_requests").select("id", { count: "exact", head: true }).eq("status", "accepted").then((r) => r.count ?? 0),
    count(supabase, "follows"),
    supabase.from("posts").select("id", { count: "exact", head: true }).gte("created_at", weekAgo).then((r) => r.count ?? 0),
    supabase.from("posts").select("id", { count: "exact", head: true }).not("intent", "is", null).gte("created_at", weekAgo).then((r) => r.count ?? 0),
    supabase.from("messages").select("id", { count: "exact", head: true }).gte("created_at", weekAgo).then((r) => r.count ?? 0),
    supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", weekAgo).then((r) => r.count ?? 0),
    topVattamsQuery(supabase),
  ]);

  return {
    totalUsers,
    usersWithAffiliation,
    usersWhoPosted,
    usersInAVattam,
    totalAffiliations,
    totalConnections,
    totalFollows,
    postsThisWeek,
    kalamPostsThisWeek,
    messagesThisWeek,
    newUsersThisWeek,
    topVattams,
  };
}

async function topVattamsQuery(supabase: ReturnType<typeof createClient>): Promise<{ name: string; members: number }[]> {
  const [{ data: members }, { data: vattams }] = await Promise.all([
    supabase.from("vattam_members").select("vattam_id"),
    supabase.from("vattams").select("id, name"),
  ]);
  const nameById = new Map((vattams ?? []).map((v) => [v.id as string, v.name as string]));
  const counts = new Map<string, number>();
  for (const m of members ?? []) {
    const id = m.vattam_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([id, members]) => ({ name: nameById.get(id) ?? "—", members }))
    .sort((a, b) => b.members - a.members)
    .slice(0, 6);
}

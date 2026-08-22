import "server-only";

import { createClient } from "@/lib/supabase/server";
import type {
  ConnectionPerson,
  ConnectionStatus,
  IncomingRequest,
  Relationship,
} from "@/lib/types/connections";

/** The current viewer's follow + connection state toward `targetId`. */
export async function getRelationship(
  targetId: string,
): Promise<Relationship> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { isFollowing: false, connection: null };

  const [followRes, connRes] = await Promise.all([
    supabase
      .from("follows")
      .select("follower_id")
      .eq("follower_id", user.id)
      .eq("followee_id", targetId)
      .maybeSingle(),
    // RLS already limits rows to ones where we're a party; scope to this pair.
    supabase
      .from("connection_requests")
      .select("id, requester_id, addressee_id, status, note")
      .or(
        `and(requester_id.eq.${user.id},addressee_id.eq.${targetId}),and(requester_id.eq.${targetId},addressee_id.eq.${user.id})`,
      )
      .maybeSingle(),
  ]);

  const connection = connRes.data
    ? {
        id: connRes.data.id as string,
        status: connRes.data.status as ConnectionStatus,
        direction: (connRes.data.requester_id === user.id
          ? "outgoing"
          : "incoming") as "outgoing" | "incoming",
        note: (connRes.data.note as string | null) ?? null,
      }
    : null;

  return { isFollowing: !!followRes.data, connection };
}

/** Accepted connections of the current user, with the other person's profile. */
export async function getMyConnections(): Promise<ConnectionPerson[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("connection_requests")
    .select(
      "requester_id, addressee_id, requester:profiles!connection_requests_requester_id_fkey (id, display_name, headline, avatar_url), addressee:profiles!connection_requests_addressee_id_fkey (id, display_name, headline, avatar_url)",
    )
    .eq("status", "accepted");
  if (error) throw error;

  // For each accepted row, the "other" person is whichever party isn't us.
  return (data ?? []).map((row: Record<string, unknown>) => {
    const other =
      (row.requester_id as string) === user.id
        ? (row.addressee as Record<string, unknown>)
        : (row.requester as Record<string, unknown>);
    return {
      profile_id: other.id as string,
      display_name: (other.display_name as string | null) ?? null,
      headline: (other.headline as string | null) ?? null,
      avatar_url: (other.avatar_url as string | null) ?? null,
    };
  });
}

/** Incoming pending requests for the current user (the addressee). */
export async function getPendingRequests(): Promise<IncomingRequest[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("connection_requests")
    .select(
      "id, note, created_at, requester:profiles!connection_requests_requester_id_fkey (id, display_name, headline, avatar_url)",
    )
    .eq("addressee_id", user.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  if (error) throw error;

  return (data ?? []).map((row: Record<string, unknown>) => {
    const requester = row.requester as Record<string, unknown>;
    return {
      id: row.id as string,
      note: (row.note as string | null) ?? null,
      created_at: row.created_at as string,
      requester: {
        profile_id: requester.id as string,
        display_name: (requester.display_name as string | null) ?? null,
        headline: (requester.headline as string | null) ?? null,
        avatar_url: (requester.avatar_url as string | null) ?? null,
      },
    };
  });
}

/** The current user's connection + following totals (for the limit counters). */
export async function getNetworkCounts(): Promise<{
  connectionCount: number;
  followingCount: number;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("network_counts");
  if (error) throw error;
  const row = (data?.[0] ?? {}) as {
    connection_count?: number;
    following_count?: number;
  };
  return {
    connectionCount: row.connection_count ?? 0,
    followingCount: row.following_count ?? 0,
  };
}

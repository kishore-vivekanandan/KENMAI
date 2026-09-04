import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getVerifiedProfileIds } from "@/features/affiliations/verified";
import type { ConnectionPerson, ConnectionStatus, IncomingRequest, Relationship } from "@/lib/types/connections";

export async function getRelationship(targetId: string, userId: string): Promise<Relationship> {
  const supabase = createClient();

  const [followRes, connRes] = await Promise.all([
    supabase.from("follows").select("follower_id").eq("follower_id", userId).eq("followee_id", targetId).maybeSingle(),
    supabase.from("connection_requests").select("id, requester_id, addressee_id, status, note")
      .or(`and(requester_id.eq.${userId},addressee_id.eq.${targetId}),and(requester_id.eq.${targetId},addressee_id.eq.${userId})`)
      .maybeSingle(),
  ]);

  const connection = connRes.data ? {
    id: connRes.data.id as string,
    status: connRes.data.status as ConnectionStatus,
    direction: (connRes.data.requester_id === userId ? "outgoing" : "incoming") as "outgoing" | "incoming",
    note: (connRes.data.note as string | null) ?? null,
  } : null;

  return { isFollowing: !!followRes.data, connection };
}

export async function getMyConnections(userId: string): Promise<ConnectionPerson[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("connection_requests")
    .select("requester_id, addressee_id, requester:profiles!connection_requests_requester_id_fkey (id, display_name, headline, avatar_url, account_status, last_active_at, presence_enabled), addressee:profiles!connection_requests_addressee_id_fkey (id, display_name, headline, avatar_url, account_status, last_active_at, presence_enabled)")
    .eq("status", "accepted")
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
  if (error) throw error;

  const others = (data ?? [])
    .map((row: Record<string, unknown>) => {
      return (row.requester_id as string) === userId
        ? (row.addressee as Record<string, unknown>)
        : (row.requester as Record<string, unknown>);
    })
    .filter((other) => (other.account_status as string) === "active");
  const verified = await getVerifiedProfileIds(others.map((o) => o.id as string));
  return others.map((other) => ({
    profile_id: other.id as string,
    display_name: (other.display_name as string | null) ?? null,
    headline: (other.headline as string | null) ?? null,
    avatar_url: (other.avatar_url as string | null) ?? null,
    last_active_at: (other.last_active_at as string | null) ?? null,
    presence_enabled: (other.presence_enabled as boolean | undefined) ?? true,
    is_verified: verified.has(other.id as string),
  }));
}

export async function getPendingRequests(userId: string): Promise<IncomingRequest[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("connection_requests")
    .select("id, note, created_at, requester:profiles!connection_requests_requester_id_fkey (id, display_name, headline, avatar_url, account_status, last_active_at, presence_enabled)")
    .eq("addressee_id", userId)
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  if (error) throw error;

  const pending = (data ?? [])
    .filter((row: Record<string, unknown>) =>
      ((row.requester as Record<string, unknown>).account_status as string) === "active");
  const verified = await getVerifiedProfileIds(
    pending.map((row) => ((row as Record<string, unknown>).requester as Record<string, unknown>).id as string),
  );
  return pending.map((row: Record<string, unknown>) => {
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
        last_active_at: (requester.last_active_at as string | null) ?? null,
        presence_enabled: (requester.presence_enabled as boolean | undefined) ?? true,
        is_verified: verified.has(requester.id as string),
      },
    };
  });
}

export async function getNetworkCounts(userId: string): Promise<{ connectionCount: number; followingCount: number }> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("network_counts", { p_user_id: userId });
  if (error) throw error;
  const row = (data?.[0] ?? {}) as { connection_count?: number; following_count?: number };
  return { connectionCount: row.connection_count ?? 0, followingCount: row.following_count ?? 0 };
}

export async function getFollowing(userId: string): Promise<ConnectionPerson[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("follows")
    .select("followee:profiles!follows_followee_id_fkey (id, display_name, headline, avatar_url, account_status, last_active_at, presence_enabled)")
    .eq("follower_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;

  const followees = (data ?? [])
    .map((row: Record<string, unknown>) => row.followee as Record<string, unknown>)
    .filter((p) => (p.account_status as string) === "active");
  const verified = await getVerifiedProfileIds(followees.map((p) => p.id as string));
  return followees.map((p) => ({
    profile_id: p.id as string,
    display_name: (p.display_name as string | null) ?? null,
    headline: (p.headline as string | null) ?? null,
    avatar_url: (p.avatar_url as string | null) ?? null,
    last_active_at: (p.last_active_at as string | null) ?? null,
    presence_enabled: (p.presence_enabled as boolean | undefined) ?? true,
    is_verified: verified.has(p.id as string),
  }));
}

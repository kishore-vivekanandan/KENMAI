import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getVerifiedProfileIds } from "@/features/affiliations/verified";
import type { SharedPerson } from "@/lib/types/discovery";

export type SharedOrganization = {
  organization_id: string;
  organization_name: string;
  organization_kind: string;
  overlapped_in_time: boolean;
};

export type PersonProfile = {
  id: string;
  display_name: string | null;
  headline: string | null;
  location: string | null;
  bio: string | null;
  avatar_url: string | null;
  profile_visibility: string;
  account_status: string;
  last_active_at: string | null;
  presence_enabled: boolean;
  is_verified: boolean;
};

export async function getPeopleWithSharedPast(userId: string): Promise<SharedPerson[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("people_with_shared_affiliations", { p_user_id: userId });
  if (error) throw error;

  // is_verified is not part of the RPC return shape — it's derived live from
  // affiliations (never the stale profiles.is_verified column) and enriched here.
  const rows = data ?? [];
  const verified = await getVerifiedProfileIds(rows.map((r) => r.profile_id));
  return rows.map((r) => ({ ...r, is_verified: verified.has(r.profile_id) }));
}

export async function getSharedOrganizations(targetId: string, userId: string): Promise<SharedOrganization[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("shared_affiliations", { p_user_id: userId, target: targetId });
  if (error) throw error;
  return (data ?? []) as SharedOrganization[];
}

export async function getProfile(id: string): Promise<PersonProfile | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, display_name, headline, location, bio, avatar_url, profile_visibility, account_status, last_active_at, presence_enabled")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const verified = await getVerifiedProfileIds([id]);
  return { ...(data as PersonProfile & { profile_visibility: string }), is_verified: verified.has(id) };
}

import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { SharedPerson } from "@/lib/types/discovery";

/** Shared organizations between the current user and one other person. */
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
};

/**
 * Everyone who shares at least one organization with the current user,
 * most-shared first. This is the discovery feed.
 */
export async function getPeopleWithSharedPast(): Promise<SharedPerson[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "people_with_shared_affiliations",
  );
  if (error) throw error;
  return (data ?? []) as SharedPerson[];
}

/**
 * The organizations the current user shares with `targetId`. The connection is
 * the shared organization itself; `overlapped_in_time` is a bonus signal, not
 * a filter.
 */
export async function getSharedOrganizations(
  targetId: string,
): Promise<SharedOrganization[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shared_affiliations", {
    target: targetId,
  });
  if (error) throw error;
  return (data ?? []) as SharedOrganization[];
}

/** A single public profile, or null if not found. */
export async function getProfile(id: string): Promise<PersonProfile | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, display_name, headline, location, bio, avatar_url")
    .eq("id", id)
    .maybeSingle();
  return (data as PersonProfile | null) ?? null;
}

import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Vattam, VattamMember, VattamPerson, VattamWithCount, KalamPost } from "@/lib/types/vattam";

export async function getAllVattams(): Promise<VattamWithCount[]> {
  const supabase = createClient();
  const [{ data: vattams, error: vErr }, { data: counts, error: cErr }] =
    await Promise.all([
      supabase.from("vattams").select("*").order("name"),
      supabase.rpc("vattam_member_counts"),
    ]);
  if (vErr) throw vErr;
  if (cErr) throw cErr;

  const countMap = new Map<string, number>(
    (counts ?? []).map((r: { vattam_id: string; member_count: number }) => [
      r.vattam_id,
      r.member_count,
    ])
  );
  return (vattams ?? []).map((v) => ({
    ...(v as Vattam),
    member_count: countMap.get(v.id) ?? 0,
  }));
}

export async function getVattamBySlug(slug: string): Promise<Vattam | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from("vattams")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  return (data as Vattam | null) ?? null;
}

export async function getVattamPeople(vattamId: string, userId: string): Promise<VattamPerson[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("vattam_people", {
    p_vattam_id: vattamId,
    p_user_id: userId,
  });
  if (error) throw error;
  return (data ?? []) as VattamPerson[];
}

/** The Kalam feed for a Vattam: affiliation-gated, intent-reciprocal posts. */
export async function getVattamFeed(vattamId: string, userId: string): Promise<KalamPost[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("vattam_feed", {
    p_user_id: userId,
    p_vattam_id: vattamId,
  });
  if (error) return [];
  return (data ?? []) as KalamPost[];
}

export async function getUserVattams(
  userId: string
): Promise<(VattamMember & { vattam: Vattam })[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("vattam_members")
    .select("*, vattam:vattams(*)")
    .eq("profile_id", userId)
    .order("joined_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as (VattamMember & { vattam: Vattam })[];
}

export async function getVattamMemberCount(vattamId: string): Promise<number> {
  const supabase = createClient();
  const { count } = await supabase
    .from("vattam_members")
    .select("id", { count: "exact", head: true })
    .eq("vattam_id", vattamId);
  return count ?? 0;
}

export async function isVattamMember(
  vattamId: string,
  userId: string
): Promise<boolean> {
  const supabase = createClient();
  const { data } = await supabase
    .from("vattam_members")
    .select("id")
    .eq("vattam_id", vattamId)
    .eq("profile_id", userId)
    .maybeSingle();
  return !!data;
}

export async function getVattamMembership(
  vattamId: string,
  userId: string
): Promise<VattamMember | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from("vattam_members")
    .select("id, profile_id, vattam_id, can_help_with, availability, here_to_learn, want_to_learn, joined_at")
    .eq("vattam_id", vattamId)
    .eq("profile_id", userId)
    .maybeSingle();
  return (data as VattamMember | null) ?? null;
}

export async function getProfileSkills(
  profileId: string
): Promise<{ skills: string[]; interests: string[] } | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from("profile_skills")
    .select("skills, interests")
    .eq("profile_id", profileId)
    .maybeSingle();
  return data ?? null;
}

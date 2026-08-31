import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * First-run onboarding guard. Call after auth() + guardDeletionPending() +
 * guardAgeVerification() on the feed. Redirects a brand-new user (no affiliation
 * yet, hasn't seen/dismissed the welcome) to /onboarding/welcome — the single
 * action that unlocks Kaenmai's value. Skippable there; once onboarded_at is set
 * or they have an affiliation, this never fires again.
 */
export async function guardOnboarding(userId: string) {
  const supabase = createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded_at")
    .eq("id", userId)
    .single();
  if (profile?.onboarded_at) return; // already welcomed/dismissed

  const { count } = await supabase
    .from("affiliations")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", userId);
  if ((count ?? 0) > 0) return; // already has an affiliation — no need

  redirect("/onboarding/welcome");
}

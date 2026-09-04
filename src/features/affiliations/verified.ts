import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * The subset of `profileIds` that are "verified" — i.e. have at least one
 * community-confirmed (T1) affiliation. Powers the VerifiedBadge on surfaces fed
 * by plain `.from()` queries (where a PostgREST embed can't compute the exists);
 * RPC-fed surfaces compute it inline instead.
 *
 * Derived live from affiliations (never the stale profiles.is_verified column),
 * so it can't go stale. One query for the whole set. Fail-soft: returns an empty
 * Set on error — a trust hiccup must never break the page that shows the name
 * (error-handling rule: recover quietly internally).
 */
export async function getVerifiedProfileIds(profileIds: string[]): Promise<Set<string>> {
  const verified = new Set<string>();
  const ids = [...new Set(profileIds.filter(Boolean))];
  if (ids.length === 0) return verified;

  const supabase = createClient();
  const { data, error } = await supabase
    .from("affiliations")
    .select("profile_id")
    .eq("verification_tier", "T1")
    .in("profile_id", ids);
  if (error) return verified;

  for (const row of data ?? []) {
    verified.add((row as Record<string, unknown>).profile_id as string);
  }
  return verified;
}

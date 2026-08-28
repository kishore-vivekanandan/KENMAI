import { createClient } from "@/lib/supabase/server";

/**
 * Returns true if the given email is allowed through the invite gate.
 *
 * The allowlist lives in the `invites` table (managed from /admin). Semantics
 * match the previous env-based behaviour:
 *   - table EMPTY     → open access, everyone allowed
 *   - table NON-EMPTY → only listed emails (case-insensitive) allowed
 *
 * Uses the service-role client internally: the `invites` table has RLS with no
 * policies, so an anon/authenticated client would read zero rows and wrongly
 * report "open access". Building the client here makes that mistake impossible
 * at any call site.
 */
export async function isInvited(email: string | null | undefined): Promise<boolean> {
  const supabase = createClient();
  const { data, error } = await supabase.from("invites").select("email");

  // Fail OPEN on a query error: preserves the env-absent default and avoids
  // locking out every sign-in (including the admin's OAuth) on a transient blip.
  if (error) return true;
  if (!data || data.length === 0) return true; // empty table → open access

  const normalized = (email ?? "").trim().toLowerCase();
  if (!normalized) return false;
  return data.some((r) => (r.email as string).toLowerCase() === normalized);
}

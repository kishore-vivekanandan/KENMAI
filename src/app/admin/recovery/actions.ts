"use server";

import { auth } from "@/auth";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

function isAdmin(userId: string) {
  return userId === process.env.KAENMAI_ADMIN_PROFILE_ID;
}

export async function updateRecoveryStatus(
  id: string,
  status: "approved" | "rejected",
  adminNotes?: string
) {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) {
    return { error: "Unauthorized" };
  }

  const supabase = createServerClient();
  
  const { error } = await supabase
    .from("recovery_requests")
    .update({ status, admin_notes: adminNotes })
    .eq("id", id);

  if (error) return { error: error.message };
  
  revalidatePath("/admin/recovery");
  return { success: true };
}

export type ProfileSearchResult = { id: string; email: string | null; display_name: string | null };

/**
 * Attach the profile display name to an authjs_users row (authjs_users.id =
 * profiles.id). Falls back to the Auth.js name when the profile has none.
 */
async function toSearchResult(
  supabase: ReturnType<typeof createServerClient>,
  user: { id: string; email: string | null; name: string | null }
): Promise<ProfileSearchResult> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();
  return { id: user.id, email: user.email, display_name: profile?.display_name ?? user.name };
}

/**
 * Look up the account whose email EXACTLY matches — used to auto-resolve the
 * recovery request's contact_email into a merge target on card load, so the
 * admin doesn't have to search when the user already gave a reachable account.
 * Returns null (not an error) when no account uses that email yet — the contact
 * email is often just a mailbox, not a Kaenmai account. Admin-only.
 */
export async function findAccountByEmail(
  email: string
): Promise<{ result: ProfileSearchResult | null } | { error: string }> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) {
    return { error: "Unauthorized" };
  }

  const trimmed = email.trim().toLowerCase();
  if (!trimmed) return { result: null };

  const supabase = createServerClient();
  const { data: user, error } = await supabase
    .from("authjs_users")
    .select("id, email, name")
    .eq("email", trimmed)
    .maybeSingle();

  if (error) return { error: error.message };
  if (!user) return { result: null };

  return { result: await toSearchResult(supabase, user) };
}

/**
 * Search for the account to merge INTO, by email or name. Email lives only in
 * authjs_users (profiles has no email column), so the match runs there; the
 * display name is pulled from the matching profile (authjs_users.id = profiles.id).
 * Admin-only. Returns the single best match or an error.
 */
export async function searchProfileByEmailOrName(
  query: string
): Promise<{ result: ProfileSearchResult } | { error: string }> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) {
    return { error: "Unauthorized" };
  }

  const trimmed = query.trim();
  if (!trimmed) return { error: "Enter an email or name to search." };

  const supabase = createServerClient();
  const { data: user, error } = await supabase
    .from("authjs_users")
    .select("id, email, name")
    .or(`email.ilike.%${trimmed}%,name.ilike.%${trimmed}%`)
    .limit(1)
    .maybeSingle();

  if (error) return { error: error.message };
  if (!user) return { error: "No account found for that email or name." };

  return { result: await toSearchResult(supabase, user) };
}

/**
 * Resolve the OLD account from the recovery request's requested_email, then merge
 * it into the admin-selected target account. The old id is never chosen by the
 * admin — it is derived from the verified request so the wrong account can't be
 * retired by a typo. Admin-only.
 */
export async function resolveAndMerge(
  requestId: string,
  requestedEmail: string,
  targetUserId: string
): Promise<{ success: boolean } | { error: string }> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) {
    return { error: "Unauthorized" };
  }

  const supabase = createServerClient();
  const { data: oldUser, error } = await supabase
    .from("authjs_users")
    .select("id")
    .eq("email", requestedEmail.trim().toLowerCase())
    .maybeSingle();

  if (error) return { error: error.message };
  if (!oldUser) return { error: `No existing account found for ${requestedEmail}.` };

  return mergeAccounts(oldUser.id, targetUserId, requestId);
}

export async function mergeAccounts(
  oldUserId: string,
  newUserId: string,
  requestId: string
) {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) {
    return { error: "Unauthorized" };
  }

  const supabase = createServerClient();

  if (oldUserId === newUserId) {
    return { error: "Old and new user IDs must be different." };
  }

  // We use a RPC for the merge to ensure it happens in a single database transaction.
  // Creating a temporary function or using a dedicated RPC is safer than multiple JS calls.
  const { data, error } = await supabase.rpc("merge_user_accounts", {
    p_old_user_id: oldUserId,
    p_new_user_id: newUserId,
  });

  if (error) return { error: error.message };
  if (data === null) return { error: "Merge failed: No result returned from database." };

  // Update recovery request status to approved
  const { error: statusError } = await supabase
    .from("recovery_requests")
    .update({ status: "approved", admin_notes: "Account merged successfully" })
    .eq("id", requestId);

  if (statusError) {
    console.error("Failed to update recovery request status:", statusError);
    // We don't throw here because the merge itself succeeded.
  }

  revalidatePath("/admin/recovery");
  return { success: true };
}

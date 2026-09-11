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

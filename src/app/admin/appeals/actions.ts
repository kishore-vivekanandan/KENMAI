"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { restorePost, restoreComment, unsuspendUser } from "@/features/admin/moderation-actions";

function isAdmin(userId: string) {
  return userId === process.env.KAENMAI_ADMIN_PROFILE_ID;
}

export async function resolveAppeal(
  appealId: string,
  status: "approved" | "rejected",
): Promise<{ success: true } | { error: string }> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };
  const resolvedBy = session.user.id;

  const supabase = createClient();

  // 1. Fetch the appeal details
  const { data: appeal, error: fetchError } = await supabase
    .from("appeals")
    .select("*")
    .eq("id", appealId)
    .single();

  if (fetchError || !appeal) return { error: "Appeal not found." };

  if (status === "approved") {
    // 2. Perform the restoration based on target type. If it fails, do NOT mark
    // the appeal approved — otherwise the admin sees success while the content
    // stays removed / the user stays suspended.
    let restore: { error: string | null };
    switch (appeal.target_type) {
      case "account":
        restore = await unsuspendUser(appeal.target_id);
        break;
      case "post":
        restore = await restorePost(appeal.target_id, appeal.id);
        break;
      case "comment":
        restore = await restoreComment(appeal.target_id, appeal.id);
        break;
      default:
        return { error: `Unknown appeal target type: ${appeal.target_type}` };
    }
    if (restore.error) return { error: restore.error };
  }

  // 3. Update appeal status
  const { error: updateError } = await supabase
    .from("appeals")
    .update({
      status,
      resolved_by: resolvedBy,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", appealId);

  if (updateError) return { error: updateError.message };

  return { success: true };
}
"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logModerationAction } from "@/features/admin/moderation-log";

type ActionResult = { error: string } | { error: null };

function isAdmin(userId: string) {
  return userId === process.env.KAENMAI_ADMIN_PROFILE_ID;
}

type ModerationNotice = {
  recipientId: string;
  actorId: string;
  type: "content_removed" | "account_suspended";
  entityId: string;
  entityType: "post" | "comment" | "user";
};

/**
 * Notify the target of a moderation action. Fail-soft: a failed insert must not
 * abort the removal/suspension it accompanies (the moderation action already
 * succeeded), but it must NOT be swallowed silently — a swallowed insert is how
 * the missing `notifications_type_check` values went unnoticed until users
 * reported never being told their content was removed. Log it so it's visible.
 */
async function notifyModerationTarget(
  supabase: ReturnType<typeof createClient>,
  notice: ModerationNotice,
): Promise<void> {
  const { error } = await supabase.from("notifications").insert({
    recipient_id: notice.recipientId,
    actor_id: notice.actorId,
    type: notice.type,
    entity_id: notice.entityId,
    entity_type: notice.entityType,
  });
  if (error) {
    console.error(
      `moderation: failed to notify ${notice.recipientId} (${notice.type}): ${error.message}`,
    );
  }
}

/** Soft-remove a post as admin. Reversible; hidden from all read paths. */
export async function removePostAsAdmin(
  postId: string,
  reportId?: string,
  reason?: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };

  const supabase = createClient();
  
  // Fetch author to notify them
  const { data: post } = await supabase
    .from("posts")
    .select("author_id")
    .eq("id", postId)
    .single();
  
  if (!post) return { error: "Post not found" };

  const { error } = await supabase
    .from("posts")
    .update({
      removed_at: new Date().toISOString(),
      removed_by: session.user.id,
      removed_reason: reason?.trim() || null,
    })
    .eq("id", postId);
  if (error) return { error: error.message };

  await logModerationAction(supabase, {
    actorId: session.user.id,
    action: "post_removed",
    targetType: "post",
    targetId: postId,
    reportId: reportId ?? null,
    detail: reason?.trim() || null,
  });

  // Notify the author
  await notifyModerationTarget(supabase, {
    recipientId: post.author_id,
    actorId: session.user.id,
    type: "content_removed",
    entityId: postId,
    entityType: "post",
  });

  revalidatePath("/admin");
  revalidatePath("/feed");
  revalidatePath(`/feed/${postId}`);
  return { error: null };
}

/** Soft-remove a comment as admin. */
export async function removeCommentAsAdmin(
  commentId: string,
  reportId?: string,
  reason?: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };

  const supabase = createClient();

  // Fetch author to notify them
  const { data: comment } = await supabase
    .from("comments")
    .select("author_id")
    .eq("id", commentId)
    .single();

  if (!comment) return { error: "Comment not found" };

  const { error } = await supabase
    .from("comments")
    .update({
      removed_at: new Date().toISOString(),
      removed_by: session.user.id,
      removed_reason: reason?.trim() || null,
    })
    .eq("id", commentId);
  if (error) return { error: error.message };

  await logModerationAction(supabase, {
    actorId: session.user.id,
    action: "comment_removed",
    targetType: "comment",
    targetId: commentId,
    reportId: reportId ?? null,
    detail: reason?.trim() || null,
  });

  // Notify the author
  await notifyModerationTarget(supabase, {
    recipientId: comment.author_id,
    actorId: session.user.id,
    type: "content_removed",
    entityId: commentId,
    entityType: "comment",
  });

  revalidatePath("/admin");
  return { error: null };
}


/** Reverse an admin post removal — makes it visible again. */
export async function restorePost(postId: string, reportId?: string, detail?: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };

  const supabase = createClient();
  const { error } = await supabase
    .from("posts")
    .update({ removed_at: null, removed_by: null, removed_reason: null })
    .eq("id", postId);
  if (error) return { error: error.message };

  await logModerationAction(supabase, {
    actorId: session.user.id,
    action: "post_restored",
    targetType: "post",
    targetId: postId,
    reportId: reportId ?? null,
    detail: detail ?? null,
  });

  revalidatePath("/admin");
  revalidatePath("/feed");
  revalidatePath(`/feed/${postId}`);
  return { error: null };
}

/** Reverse an admin comment removal. */
export async function restoreComment(commentId: string, reportId?: string, detail?: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };

  const supabase = createClient();
  const { error } = await supabase
    .from("comments")
    .update({ removed_at: null, removed_by: null, removed_reason: null })
    .eq("id", commentId);
  if (error) return { error: error.message };

  await logModerationAction(supabase, {
    actorId: session.user.id,
    action: "comment_restored",
    targetType: "comment",
    targetId: commentId,
    reportId: reportId ?? null,
    detail: detail ?? null,
  });

  revalidatePath("/admin");
  return { error: null };
}

/** Suspend a user's account. Blocks them from the app and hides them from others. */
export async function suspendUser(
  userId: string,
  reportId?: string,
  reason?: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };
  if (userId === session.user.id) return { error: "You can't suspend your own account." };

  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ account_status: "suspended" })
    .eq("id", userId);
  if (error) return { error: error.message };

  await logModerationAction(supabase, {
    actorId: session.user.id,
    action: "user_suspended",
    targetType: "user",
    targetId: userId,
    reportId: reportId ?? null,
    detail: reason?.trim() || null,
  });

  // Notify the user about the suspension
  await notifyModerationTarget(supabase, {
    recipientId: userId,
    actorId: session.user.id,
    type: "account_suspended",
    entityId: userId,
    entityType: "user",
  });

  revalidatePath("/admin");
  return { error: null };
}


/** Lift a suspension, returning the account to active. */
export async function unsuspendUser(userId: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };

  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ account_status: "active" })
    .eq("id", userId)
    .eq("account_status", "suspended");
  if (error) return { error: error.message };

  await logModerationAction(supabase, {
    actorId: session.user.id,
    action: "user_unsuspended",
    targetType: "user",
    targetId: userId,
  });

  revalidatePath("/admin");
  return { error: null };
}

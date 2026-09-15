"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logModerationAction } from "@/features/admin/moderation-log";

type ActionResult = { error: string } | { error: null };

function isAdmin(userId: string) {
  return userId === process.env.KAENMAI_ADMIN_PROFILE_ID;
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
  await supabase
    .from("notifications")
    .insert({
      recipient_id: post.author_id,
      actor_id: session.user.id,
      type: "content_removed",
      entity_id: postId,
      entity_type: "post",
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
  await supabase
    .from("notifications")
    .insert({
      recipient_id: comment.author_id,
      actor_id: session.user.id,
      type: "content_removed",
      entity_id: commentId,
      entity_type: "comment",
    });

  revalidatePath("/admin");
  return { error: null };
}


/** Reverse an admin post removal — makes it visible again. */
export async function restorePost(postId: string, reportId?: string): Promise<ActionResult> {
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
  });

  revalidatePath("/admin");
  revalidatePath("/feed");
  revalidatePath(`/feed/${postId}`);
  return { error: null };
}

/** Reverse an admin comment removal. */
export async function restoreComment(commentId: string, reportId?: string): Promise<ActionResult> {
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
  await supabase
    .from("notifications")
    .insert({
      recipient_id: userId,
      actor_id: session.user.id,
      type: "account_suspended",
      entity_id: userId,
      entity_type: "user",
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

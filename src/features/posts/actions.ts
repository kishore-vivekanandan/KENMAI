"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { REACTION_KINDS, type ReactionKind } from "@/lib/types/posts";

export type ActionResult = { error: string } | { error: null };

const POST_MAX = 3000;
const COMMENT_MAX = 2000;

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export async function createPost(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const body = String(formData.get("body") ?? "").trim();
  if (!body) return { error: "Write something first." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("posts")
    .insert({ author_id: uid, body: body.slice(0, POST_MAX) });
  if (error) return { error: error.message };

  revalidatePath("/feed");
  return { error: null };
}

export async function deletePost(postId: string): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("posts")
    .delete()
    .eq("id", postId)
    .eq("author_id", uid);
  if (error) return { error: error.message };

  revalidatePath("/feed");
  return { error: null };
}

export async function addComment(
  postId: string,
  body: string,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const trimmed = body.trim();
  if (!trimmed) return { error: "Write something first." };

  const supabase = await createClient();
  const { error } = await supabase.from("comments").insert({
    post_id: postId,
    author_id: uid,
    body: trimmed.slice(0, COMMENT_MAX),
  });
  if (error) return { error: error.message };

  revalidatePath(`/feed/${postId}`);
  revalidatePath("/feed");
  return { error: null };
}

export async function deleteComment(
  commentId: string,
  postId: string,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("comments")
    .delete()
    .eq("id", commentId)
    .eq("author_id", uid);
  if (error) return { error: error.message };

  revalidatePath(`/feed/${postId}`);
  return { error: null };
}

/**
 * Sets, changes, or clears the current user's reaction on a post. Reacting
 * with the same kind again removes it (toggle); a different kind replaces it.
 */
export async function react(
  postId: string,
  kind: ReactionKind,
): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };
  if (!REACTION_KINDS.some((r) => r.kind === kind)) {
    return { error: "Unknown reaction." };
  }

  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("reactions")
    .select("id, kind")
    .eq("profile_id", uid)
    .eq("post_id", postId)
    .maybeSingle();

  let error;
  if (!existing) {
    ({ error } = await supabase
      .from("reactions")
      .insert({ profile_id: uid, post_id: postId, kind }));
  } else if (existing.kind === kind) {
    ({ error } = await supabase.from("reactions").delete().eq("id", existing.id));
  } else {
    ({ error } = await supabase
      .from("reactions")
      .update({ kind })
      .eq("id", existing.id));
  }
  if (error) return { error: error.message };

  revalidatePath("/feed");
  revalidatePath(`/feed/${postId}`);
  return { error: null };
}

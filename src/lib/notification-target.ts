import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Resolves the post id a notification should link to.
 *
 * The `post_comment` notification stores the *comment* id in `entity_id` (and
 * a `post_mention` inside a comment can too), so routing to `/feed/{entity_id}`
 * 404s. When `entity_type` is `comment`, we look up the comment's `post_id`.
 * `post_reaction` and top-level `post_mention` already store the post id.
 *
 * Returns the post id, or null if it can't be resolved (caller falls back to
 * a safe route like `/feed`).
 */
export async function resolvePostId(
  entityId: string | null,
  entityType: string | null,
): Promise<string | null> {
  if (!entityId) return null;
  if (entityType !== "comment") return entityId;

  const supabase = createClient();
  const { data } = await supabase
    .from("comments")
    .select("post_id")
    .eq("id", entityId)
    .maybeSingle();
  // If the row isn't a comment after all (mislabeled entity_type), fall back to
  // treating entity_id as a post id rather than losing the link entirely.
  return (data?.post_id as string | undefined) ?? entityId;
}

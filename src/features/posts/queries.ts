import "server-only";

import { createClient } from "@/lib/supabase/server";
import type {
  Comment,
  FeedItem,
  ReactionKind,
  ReactionSummary,
} from "@/lib/types/posts";

/** The current user's feed: own posts + follows + accepted connections. */
export async function getFeed(): Promise<FeedItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("feed");
  if (error) throw error;
  return (data ?? []) as FeedItem[];
}

/** A single post as a feed-shaped item (reuses feed() then narrows). */
export async function getPost(id: string): Promise<FeedItem | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: post, error } = await supabase
    .from("posts")
    .select(
      "id, author_id, body, created_at, author:profiles!posts_author_id_fkey (display_name, avatar_url)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!post) return null;

  const [{ count: commentCount }, { count: reactionCount }, myReactionRes] =
    await Promise.all([
      supabase
        .from("comments")
        .select("id", { count: "exact", head: true })
        .eq("post_id", id),
      supabase
        .from("reactions")
        .select("id", { count: "exact", head: true })
        .eq("post_id", id),
      user
        ? supabase
            .from("reactions")
            .select("kind")
            .eq("post_id", id)
            .eq("profile_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  // Supabase types a to-one embedded join as an array; normalize to one row.
  const authorRaw = post.author as unknown;
  const author = (Array.isArray(authorRaw) ? authorRaw[0] : authorRaw) as
    | { display_name: string | null; avatar_url: string | null }
    | null
    | undefined;

  return {
    id: post.id as string,
    author_id: post.author_id as string,
    author_name: author?.display_name ?? null,
    author_avatar: author?.avatar_url ?? null,
    body: post.body as string,
    created_at: post.created_at as string,
    comment_count: commentCount ?? 0,
    reaction_count: reactionCount ?? 0,
    my_reaction: (myReactionRes.data?.kind as ReactionKind | undefined) ?? null,
  };
}

/** Comments on a post, oldest first, joined to their author. */
export async function getComments(postId: string): Promise<Comment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .select(
      "id, post_id, author_id, body, created_at, author:profiles!comments_author_id_fkey (id, display_name, avatar_url)",
    )
    .eq("post_id", postId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as Comment[];
}

/** Count of reactions per kind on a post. */
export async function getReactionSummary(
  postId: string,
): Promise<ReactionSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reactions")
    .select("kind")
    .eq("post_id", postId);
  if (error) throw error;

  const summary: ReactionSummary = {};
  for (const row of data ?? []) {
    const kind = (row as { kind: ReactionKind }).kind;
    summary[kind] = (summary[kind] ?? 0) + 1;
  }
  return summary;
}

import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Comment, FeedItem, ReactionKind, ReactionSummary } from "@/lib/types/posts";

export async function getFeed(userId: string): Promise<FeedItem[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("feed", { p_user_id: userId });
  if (error) throw error;
  return (data ?? []) as FeedItem[];
}

export async function getPost(id: string, userId: string): Promise<FeedItem | null> {
  const supabase = createClient();
  const { data: post, error } = await supabase
    .from("posts")
    .select("id, author_id, body, intent, created_at, author:profiles!posts_author_id_fkey (display_name, avatar_url)")
    .eq("id", id)
    .is("removed_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!post) return null;

  const [{ count: commentCount }, { count: reactionCount }, myReactionRes] = await Promise.all([
    supabase.from("comments").select("id", { count: "exact", head: true }).eq("post_id", id).is("removed_at", null),
    supabase.from("reactions").select("id", { count: "exact", head: true }).eq("post_id", id),
    supabase.from("reactions").select("kind").eq("post_id", id).eq("profile_id", userId).maybeSingle(),
  ]);

  const authorRaw = post.author as unknown;
  const author = (Array.isArray(authorRaw) ? authorRaw[0] : authorRaw) as { display_name: string | null; avatar_url: string | null } | null | undefined;

  return {
    id: post.id as string,
    author_id: post.author_id as string,
    author_name: author?.display_name ?? null,
    author_avatar: author?.avatar_url ?? null,
    body: post.body as string,
    intent: (post.intent as "ask" | "offer" | "share" | null) ?? null,
    created_at: post.created_at as string,
    comment_count: commentCount ?? 0,
    reaction_count: reactionCount ?? 0,
    my_reaction: (myReactionRes.data?.kind as ReactionKind | undefined) ?? null,
    vattam_tags: [],
  };
}

export type PublicPost = {
  id: string;
  author_id: string;
  author_name: string | null;
  author_avatar: string | null;
  body: string;
  created_at: string;
  comment_count: number;
  reaction_count: number;
  reaction_summary: ReactionSummary;
};

export async function getPublicPost(id: string): Promise<PublicPost | null> {
  const supabase = createClient();
  const { data: post, error } = await supabase
    .from("posts")
    .select("id, author_id, body, intent, created_at, author:profiles!posts_author_id_fkey (display_name, avatar_url)")
    .eq("id", id)
    .is("removed_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!post) return null;

  const [{ count: commentCount }, reactions] = await Promise.all([
    supabase.from("comments").select("id", { count: "exact", head: true }).eq("post_id", id).is("removed_at", null),
    supabase.from("reactions").select("kind").eq("post_id", id),
  ]);

  const authorRaw = post.author as unknown;
  const author = (Array.isArray(authorRaw) ? authorRaw[0] : authorRaw) as { display_name: string | null; avatar_url: string | null } | null | undefined;

  const summary: ReactionSummary = {};
  for (const row of reactions.data ?? []) {
    const kind = (row as { kind: ReactionKind }).kind;
    summary[kind] = (summary[kind] ?? 0) + 1;
  }

  return {
    id: post.id as string,
    author_id: post.author_id as string,
    author_name: author?.display_name ?? null,
    author_avatar: author?.avatar_url ?? null,
    body: post.body as string,
    created_at: post.created_at as string,
    comment_count: commentCount ?? 0,
    reaction_count: Object.values(summary).reduce((a, b) => a + b, 0),
    reaction_summary: summary,
  };
}

export async function getComments(postId: string): Promise<Comment[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("comments")
    .select("id, post_id, author_id, body, created_at, author:profiles!comments_author_id_fkey (id, display_name, avatar_url)")
    .eq("post_id", postId)
    .is("removed_at", null)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as Comment[];
}

export async function getReactionSummary(postId: string): Promise<ReactionSummary> {
  const supabase = createClient();
  const { data, error } = await supabase.from("reactions").select("kind").eq("post_id", postId);
  if (error) throw error;
  const summary: ReactionSummary = {};
  for (const row of data ?? []) {
    const kind = (row as { kind: ReactionKind }).kind;
    summary[kind] = (summary[kind] ?? 0) + 1;
  }
  return summary;
}

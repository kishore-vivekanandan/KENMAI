import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getVerifiedProfileIds } from "@/features/affiliations/verified";
import type { Comment, FeedItem, ReactionKind, ReactionSummary, VattamTag } from "@/lib/types/posts";

export async function getFeed(userId: string): Promise<FeedItem[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("feed", { p_user_id: userId });
  if (error) throw error;
  return (data ?? []) as FeedItem[];
}

export async function getFeedPosts(userId: string, view: "everyone" | "me"): Promise<FeedItem[]> {
  if (view === "me") {
    return getPostsByUser(userId, userId);
  }
  return getFeed(userId);
}

export async function getPost(id: string, userId: string): Promise<FeedItem | null> {
  const supabase = createClient();
  const { data: post, error } = await supabase
    .from("posts")
    .select("id, author_id, body, intent, created_at, removed_at, removed_reason, author:profiles!posts_author_id_fkey (display_name, avatar_url, account_status)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!post) return null;

  // If removed, only the author can see it.
  if (post.removed_at && post.author_id !== userId) return null;

  // A post by a suspended author is not viewable by others.
  const authorStatusRaw = post.author as unknown;
  const authorStatus = (Array.isArray(authorStatusRaw) ? authorStatusRaw[0] : authorStatusRaw) as { account_status?: string } | null | undefined;
  if (authorStatus?.account_status && authorStatus.account_status !== "active" && post.author_id !== userId) return null;

  const [{ count: commentCount }, { count: reactionCount }, myReactionRes] = await Promise.all([
    supabase.from("comments").select("id", { count: "exact", head: true }).eq("post_id", id).is("removed_at", null),
    supabase.from("reactions").select("id", { count: "exact", head: true }).eq("post_id", id),
    supabase.from("reactions").select("kind").eq("post_id", id).eq("profile_id", userId).maybeSingle(),
  ]);

  const authorRaw = post.author as unknown;
  const author = (Array.isArray(authorRaw) ? authorRaw[0] : authorRaw) as { display_name: string | null; avatar_url: string | null } | null | undefined;

  const verified = await getVerifiedProfileIds([post.author_id as string]);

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
    author_is_verified: verified.has(post.author_id as string),
    removed_at: post.removed_at,
    removed_reason: post.removed_reason,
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
  author_is_verified: boolean;
};

export async function getPublicPost(id: string): Promise<PublicPost | null> {
  const supabase = createClient();
  const { data: post, error } = await supabase
    .from("posts")
    .select("id, author_id, body, intent, created_at, author:profiles!posts_author_id_fkey (display_name, avatar_url, account_status)")
    .eq("id", id)
    .is("removed_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!post) return null;

  // A post by a suspended author is not publicly viewable.
  const pubAuthorRaw = post.author as unknown;
  const pubAuthor = (Array.isArray(pubAuthorRaw) ? pubAuthorRaw[0] : pubAuthorRaw) as { account_status?: string } | null | undefined;
  if (pubAuthor?.account_status && pubAuthor.account_status !== "active") return null;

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

  const verified = await getVerifiedProfileIds([post.author_id as string]);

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
    author_is_verified: verified.has(post.author_id as string),
  };
}

export async function getComments(postId: string, viewerId: string): Promise<Comment[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("comments")
    .select("id, post_id, author_id, body, created_at, removed_at, removed_reason, author:profiles!comments_author_id_fkey (id, display_name, avatar_url, account_status)")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  // A removed comment is shown only to its author (so they can see it and
  // appeal); everyone else sees it drop out. Comments by suspended authors stay
  // hidden from others regardless.
  const visible = (data ?? []).filter((c) => {
    if (c.removed_at && c.author_id !== viewerId) return false;
    const a = c.author as unknown;
    const author = (Array.isArray(a) ? a[0] : a) as { account_status?: string } | null | undefined;
    const authorActive = !author?.account_status || author.account_status === "active";
    return authorActive || c.author_id === viewerId;
  });

  const verified = await getVerifiedProfileIds(visible.map((c) => c.author_id as string));

  return visible.map((c) => {
    const a = c.author as unknown;
    const author = (Array.isArray(a) ? a[0] : a) as
      | { id: string; display_name: string | null; avatar_url: string | null }
      | null
      | undefined;
    return {
      id: c.id as string,
      post_id: c.post_id as string,
      author_id: c.author_id as string,
      body: c.body as string,
      created_at: c.created_at as string,
      author: author
        ? {
            id: author.id,
            display_name: author.display_name,
            avatar_url: author.avatar_url,
            is_verified: verified.has(c.author_id as string),
          }
        : null,
      removed_at: c.removed_at,
      removed_reason: c.removed_reason,
    };
  });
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

export async function getPostsByUser(authorId: string, viewerId: string): Promise<FeedItem[]> {
  const supabase = createClient();
  // The embedded relationship is named after the foreign table (`vattams`), not
  // `vattam` — PostgREST rejects an unknown relationship name and returns an error
  // for the whole select. `vattams:vattams(...)` aliases it back to a stable key.
  const { data, error } = await supabase
    .from("posts")
    .select(`
      id,
      author_id,
      body,
      intent,
      created_at,
      removed_at,
      removed_reason,
      author:profiles!posts_author_id_fkey (display_name, avatar_url, account_status),
      post_vattams ( vattams (id, name, emoji, slug) )
    `)
    .eq("author_id", authorId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  const rows = data ?? [];
  // Only filter out removed posts if the viewer is NOT the author.
  const visibleRows = rows.filter(p => !p.removed_at || p.author_id === viewerId);
  const postIds = visibleRows.map((p) => p.id as string);

  // Real comment/reaction counts + the viewer's own reaction, so posts on a
  // profile behave exactly like feed posts (the reaction bar and comment link).
  const [comments, reactions, myReactions] = await Promise.all([
    supabase.from("comments").select("post_id").in("post_id", postIds).is("removed_at", null),
    supabase.from("reactions").select("post_id").in("post_id", postIds),
    supabase.from("reactions").select("post_id, kind").in("post_id", postIds).eq("profile_id", viewerId),
  ]);

  const commentCounts = new Map<string, number>();
  for (const c of comments.data ?? []) commentCounts.set(c.post_id as string, (commentCounts.get(c.post_id as string) ?? 0) + 1);
  const reactionCounts = new Map<string, number>();
  for (const r of reactions.data ?? []) reactionCounts.set(r.post_id as string, (reactionCounts.get(r.post_id as string) ?? 0) + 1);
  const myReactionByPost = new Map<string, ReactionKind>();
  for (const r of myReactions.data ?? []) myReactionByPost.set(r.post_id as string, r.kind as ReactionKind);

  const verified = await getVerifiedProfileIds([authorId]);

  return visibleRows.map((post) => {
    const authorRaw = post.author as unknown;
    const author = (Array.isArray(authorRaw) ? authorRaw[0] : authorRaw) as { display_name: string | null; avatar_url: string | null; account_status?: string } | null | undefined;

    const postVattams = (post.post_vattams as { vattams: VattamTag | VattamTag[] | null }[]) ?? [];
    const vattam_tags = postVattams
      .map((pv) => (Array.isArray(pv.vattams) ? pv.vattams[0] : pv.vattams))
      .filter((v): v is VattamTag => v != null)
      .map((v) => ({ id: v.id, name: v.name, emoji: v.emoji, slug: v.slug }));

    const postId = post.id as string;
    return {
      id: postId,
      author_id: post.author_id as string,
      author_name: author?.display_name ?? null,
      author_avatar: author?.avatar_url ?? null,
      body: post.body as string,
      intent: (post.intent as "ask" | "offer" | "share" | null) ?? null,
      created_at: post.created_at as string,
      comment_count: commentCounts.get(postId) ?? 0,
      reaction_count: reactionCounts.get(postId) ?? 0,
      my_reaction: myReactionByPost.get(postId) ?? null,
      vattam_tags,
      author_is_verified: verified.has(post.author_id as string),
      removed_at: post.removed_at,
      removed_reason: post.removed_reason,
    };
  });
}


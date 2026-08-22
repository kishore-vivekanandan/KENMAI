import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getComments,
  getPost,
  getReactionSummary,
} from "@/features/posts/queries";
import { linkify } from "@/features/posts/linkify";
import { ReactionBar } from "@/features/posts/reaction-bar";
import { CommentComposer } from "@/features/posts/comment-composer";
import { DeleteCommentButton } from "@/features/posts/delete-comment-button";
import { timeAgo } from "@/lib/time";
import { REACTION_KINDS } from "@/lib/types/posts";
import { Navbar } from "@/components/navbar";

export default async function PostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [post, comments, reactions] = await Promise.all([
    getPost(id),
    getComments(id),
    getReactionSummary(id),
  ]);

  if (!post) notFound();

  const authorName = post.author_name ?? "Someone";
  const reactionChips = REACTION_KINDS.filter((r) => reactions[r.kind]);

  return (
    <>
      <Navbar active="feed" />
      <div className="k-page">
        <Link href="/feed" className="k-back" style={{ marginBottom: "1.5rem", display: "inline-flex" }}>
          ← Back to feed
        </Link>

        <article className="k-card" style={{ marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1rem" }}>
            <Link href={`/people/${post.author_id}`} style={{ flexShrink: 0 }}>
              {post.author_avatar ? (
                <Image
                  src={post.author_avatar}
                  alt=""
                  width={44}
                  height={44}
                  style={{ borderRadius: "999px" }}
                />
              ) : (
                <div className="k-avatar-fallback" style={{ width: 44, height: 44, fontSize: "1rem" }}>
                  {authorName.charAt(0).toUpperCase()}
                </div>
              )}
            </Link>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.1rem" }}>
              <Link href={`/people/${post.author_id}`} style={{ fontWeight: 600, color: "var(--text-primary)", textDecoration: "none" }}>
                {authorName}
              </Link>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                {timeAgo(post.created_at)}
              </span>
            </div>
          </div>

          <p style={{ whiteSpace: "pre-wrap", fontSize: "0.95rem", lineHeight: 1.7, color: "var(--text-primary)", marginBottom: "1rem" }}>
            {linkify(post.body)}
          </p>

          {reactionChips.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem" }}>
              {reactionChips.map((r) => (
                <span key={r.kind} style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                  {r.emoji} {reactions[r.kind]}
                </span>
              ))}
            </div>
          )}

          <ReactionBar
            postId={post.id}
            reactionCount={post.reaction_count}
            myReaction={post.my_reaction}
          />
        </article>

        <section>
          <h2 className="k-section-title" style={{ marginBottom: "1rem" }}>
            {comments.length === 0
              ? "Comments"
              : `${comments.length} comment${comments.length === 1 ? "" : "s"}`}
          </h2>

          <CommentComposer postId={post.id} />

          <ul style={{ display: "flex", flexDirection: "column", gap: "1rem", marginTop: "1.25rem", listStyle: "none", padding: 0 }}>
            {comments.map((c) => {
              const cName = c.author?.display_name ?? "Someone";
              const mine = c.author_id === user.id;
              return (
                <li key={c.id} style={{ display: "flex", gap: "0.65rem" }}>
                  <Link href={`/people/${c.author_id}`} style={{ flexShrink: 0 }}>
                    {c.author?.avatar_url ? (
                      <Image
                        src={c.author.avatar_url}
                        alt=""
                        width={34}
                        height={34}
                        style={{ borderRadius: "999px" }}
                      />
                    ) : (
                      <div className="k-avatar-fallback" style={{ width: 34, height: 34, fontSize: "0.8rem" }}>
                        {cName.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </Link>
                  <div style={{ flex: 1, background: "var(--surface)", borderRadius: "10px", padding: "0.6rem 0.85rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.2rem" }}>
                      <Link href={`/people/${c.author_id}`} style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", textDecoration: "none" }}>
                        {cName}
                      </Link>
                      <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                        {timeAgo(c.created_at)}
                      </span>
                      {mine && <DeleteCommentButton commentId={c.id} postId={post.id} />}
                    </div>
                    <p style={{ whiteSpace: "pre-wrap", fontSize: "0.875rem", color: "var(--text-primary)", margin: 0 }}>
                      {linkify(c.body)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}

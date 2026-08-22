import Image from "next/image";
import Link from "next/link";
import { linkify } from "./linkify";
import { ReactionBar } from "./reaction-bar";
import { DeletePostButton } from "./delete-post-button";
import { timeAgo } from "@/lib/time";
import type { FeedItem } from "@/lib/types/posts";

export function PostCard({
  post,
  currentUserId,
}: {
  post: FeedItem;
  currentUserId: string;
}) {
  const name = post.author_name ?? "Someone";
  const isMine = post.author_id === currentUserId;

  return (
    <article className="k-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
      {/* Author row */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
        <Link href={`/people/${post.author_id}`} style={{ flexShrink: 0 }}>
          {post.author_avatar ? (
            <Image
              src={post.author_avatar}
              alt=""
              width={40}
              height={40}
              style={{ borderRadius: "999px" }}
            />
          ) : (
            <div className="k-avatar-fallback" style={{ width: 40, height: 40, fontSize: "0.95rem" }}>
              {name.charAt(0).toUpperCase()}
            </div>
          )}
        </Link>
        <div style={{ flex: 1 }}>
          <Link
            href={`/people/${post.author_id}`}
            style={{ fontWeight: 600, color: "var(--text-primary)", textDecoration: "none", fontSize: "0.9rem" }}
          >
            {name}
          </Link>
          <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: "0.05rem 0 0" }}>
            {timeAgo(post.created_at)}
          </p>
        </div>
        {isMine && <DeletePostButton postId={post.id} />}
      </div>

      {/* Body */}
      <p style={{
        whiteSpace: "pre-wrap", fontSize: "0.925rem", lineHeight: 1.7,
        color: "var(--text-primary)", margin: 0,
      }}>
        {linkify(post.body)}
      </p>

      {/* Divider */}
      <hr className="k-divider" />

      {/* Reactions + comment link */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
        <ReactionBar
          postId={post.id}
          reactionCount={post.reaction_count}
          myReaction={post.my_reaction}
        />
        <Link
          href={`/feed/${post.id}`}
          style={{
            fontSize: "0.78rem", fontWeight: 500, color: "var(--text-muted)",
            textDecoration: "none", transition: "color 0.15s",
          }}
          onMouseOver={(e) => (e.currentTarget.style.color = "var(--teal)")}
          onMouseOut={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
        >
          {post.comment_count === 0
            ? "Comment"
            : `${post.comment_count} comment${post.comment_count === 1 ? "" : "s"}`}
        </Link>
      </div>
    </article>
  );
}

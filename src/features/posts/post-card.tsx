import Image from "next/image";
import Link from "next/link";
import { sanitizePostHtml, HTML_RE, renderMentions } from "@/lib/sanitize";
import { linkify } from "./linkify";
import { ReactionBar } from "./reaction-bar";
import { PostMenu } from "./post-menu";
import { RemovedContentBanner } from "./removed-content-banner";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";
import { timeAgo } from "@/lib/time";
import type { FeedItem } from "@/lib/types/posts";
import type { Vattam } from "@/lib/types/vattam";

function PostBody({ body }: { body: string }) {
  if (HTML_RE.test(body)) {
    const clean = renderMentions(sanitizePostHtml(body));
    return <div className="k-post-body" dangerouslySetInnerHTML={{ __html: clean }} />;
  }
  return (
    <p style={{ whiteSpace: "pre-wrap", fontSize: "0.925rem", lineHeight: 1.7, color: "var(--text-primary)", margin: 0 }}>
      {linkify(body)}
    </p>
  );
}

export function PostCard({
  post,
  currentUserId,
  allVattams = [],
  myVattamIds = [],
}: {
  post: FeedItem;
  currentUserId: string;
  allVattams?: Vattam[];
  myVattamIds?: string[];
}) {
  const name = post.author_name ?? "Someone";
  const isMine = post.author_id === currentUserId;
  const isRemoved = !!post.removed_at;

  return (
    <article className="k-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
        <Link href={`/people/${post.author_id}`} style={{ flexShrink: 0 }}>
          {post.author_avatar ? (
            <Image src={post.author_avatar} alt="" width={40} height={40} style={{ borderRadius: "999px" }} />
          ) : (
            <div className="k-avatar-fallback" style={{ width: 40, height: 40, fontSize: "0.95rem" }}>
              {name.charAt(0).toUpperCase()}
            </div>
          )}
        </Link>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
            <Link href={`/people/${post.author_id}`} style={{ fontWeight: 600, color: "var(--text-primary)", textDecoration: "none", fontSize: "0.9rem" }}>
              {name}
            </Link>
            <VerifiedBadge verified={post.author_is_verified} />
            {post.intent && (
              <span style={{ fontSize: "0.7rem", fontWeight: 700, borderRadius: "999px", padding: "0.05rem 0.45rem", whiteSpace: "nowrap",
                background: post.intent === "ask" ? "rgba(217,119,6,0.12)" : post.intent === "offer" ? "rgba(13,148,136,0.14)" : "rgba(100,116,139,0.14)",
                color: post.intent === "ask" ? "#b45309" : post.intent === "offer" ? "var(--teal)" : "#475569" }}>
                {post.intent === "ask" ? "Ask" : post.intent === "offer" ? "Offer" : "Share"}
              </span>
            )}
            {post.vattam_tags?.map((v) => (
              <Link
                key={v.id}
                href={`/discovery/${v.slug}`}
                style={{ fontSize: "0.72rem", fontWeight: 500, color: "var(--teal)", textDecoration: "none", border: "1px solid rgba(13,148,136,0.3)", borderRadius: "999px", padding: "0.05rem 0.45rem", background: "rgba(13,148,136,0.06)", whiteSpace: "nowrap" }}
              >
                {v.emoji} {v.name}
              </Link>
            ))}
          </div>
          <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: "0.05rem 0 0" }}>
            {timeAgo(post.created_at)}
          </p>
        </div>
        <PostMenu
          postId={post.id}
          currentBody={post.body}
          currentVattamTags={post.vattam_tags ?? []}
          allVattams={allVattams}
          myVattamIds={myVattamIds}
          isMine={isMine}
        />
      </div>

      {isRemoved && <RemovedContentBanner targetType="post" targetId={post.id} reason={post.removed_reason} />}
      <div style={isRemoved ? { opacity: 0.55 } : undefined}>
        <PostBody body={post.body} />
      </div>
      <hr className="k-divider" />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
        <ReactionBar postId={post.id} reactionCount={post.reaction_count} myReaction={post.my_reaction} />
        <Link href={`/feed/${post.id}`} className="k-comment-link">
          {post.comment_count === 0 ? "Comment" : `${post.comment_count} comment${post.comment_count === 1 ? "" : "s"}`}
        </Link>
      </div>
    </article>
  );
}

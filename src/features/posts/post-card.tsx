import Image from "next/image";
import Link from "next/link";
import { sanitizePostHtml, HTML_RE } from "@/lib/sanitize";
import { linkify } from "./linkify";
import { ReactionBar } from "./reaction-bar";
import { DeletePostButton } from "./delete-post-button";
import { EditPostButton } from "./edit-post-button";
import { ShareButton } from "./share-button";
import { timeAgo } from "@/lib/time";
import type { FeedItem } from "@/lib/types/posts";
import type { Vattam } from "@/lib/types/vattam";

function renderMentions(html: string): string {
  // People mentions: <span data-mention data-id="ID" data-label="NAME">
  let out = html.replace(
    /<span[^>]*data-mention[^>]*data-id="([^"]*)"[^>]*data-label="([^"]*)"[^>]*>.*?<\/span>/g,
    (_m, id: string, label: string) => `<a href="/people/${id}" class="k-mention-link">@${label}</a>`
  );
  // Vattam tags: <span data-type="vattam-tag" data-id="ID" data-label="NAME">
  out = out.replace(
    /<span[^>]*data-type="vattam-tag"[^>]*data-id="([^"]*)"[^>]*data-label="([^"]*)"[^>]*>.*?<\/span>/g,
    (_m, _id: string, label: string) => `<a href="/discovery/${label.toLowerCase().replace(/\s+/g, "-")}" class="k-vattam-tag-link">#${label}</a>`
  );
  return out;
}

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
}: {
  post: FeedItem;
  currentUserId: string;
  allVattams?: Vattam[];
}) {
  const name = post.author_name ?? "Someone";
  const isMine = post.author_id === currentUserId;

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
            {post.vattam_tags?.map((v) => (
              <Link
                key={v.id}
                href={`/discovery/${v.slug}`}
                style={{
                  fontSize: "0.72rem", fontWeight: 500, color: "var(--teal)",
                  textDecoration: "none", border: "1px solid rgba(13,148,136,0.3)",
                  borderRadius: "999px", padding: "0.05rem 0.45rem",
                  background: "rgba(13,148,136,0.06)", whiteSpace: "nowrap",
                }}
              >
                {v.emoji} {v.name}
              </Link>
            ))}
          </div>
          <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: "0.05rem 0 0" }}>
            {timeAgo(post.created_at)}
          </p>
        </div>
        {isMine && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", flexShrink: 0 }}>
            <EditPostButton
              postId={post.id}
              currentBody={post.body}
              currentVattamTags={post.vattam_tags ?? []}
              allVattams={allVattams}
            />
            <DeletePostButton postId={post.id} />
          </div>
        )}
      </div>

      <PostBody body={post.body} />
      <hr className="k-divider" />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
        <ReactionBar postId={post.id} reactionCount={post.reaction_count} myReaction={post.my_reaction} />
        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
          <Link href={`/feed/${post.id}`} className="k-comment-link">
            {post.comment_count === 0 ? "Comment" : `${post.comment_count} comment${post.comment_count === 1 ? "" : "s"}`}
          </Link>
          <ShareButton postId={post.id} />
        </div>
      </div>
    </article>
  );
}

import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { sanitizePostHtml, HTML_RE, renderMentions } from "@/lib/sanitize";
import { getComments, getPost, getReactionSummary } from "@/features/posts/queries";
import { markPostNotificationsReadQuery } from "@/features/notifications/queries";
import { linkify } from "@/features/posts/linkify";
import { ReactionBar } from "@/features/posts/reaction-bar";
import { PostMenu } from "@/features/posts/post-menu";
import { RemovedContentBanner } from "@/features/posts/removed-content-banner";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";
import { getAllVattams, getUserVattams } from "@/features/vattam/queries";
import { ShareButton } from "@/features/posts/share-button";
import { CommentComposer } from "@/features/posts/comment-composer";
import { DeleteCommentButton } from "@/features/posts/delete-comment-button";
import { ReportButton } from "@/features/reports/report-button";
import { timeAgo } from "@/lib/time";
import { REACTION_KINDS } from "@/lib/types/posts";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [post, comments, reactions, allVattams, myVattamMemberships] = await Promise.all([
    getPost(id, session.user.id),
    getComments(id, session.user.id),
    getReactionSummary(id),
    getAllVattams(),
    getUserVattams(session.user.id),
  ]);

  if (!post) notFound();

  // Clear this post's bell notifications (reaction/comment/mention) now that
  // the user is viewing it, so the app-icon badge drops after a push tap.
  await markPostNotificationsReadQuery(id, session.user.id);

  const authorName = post.author_name ?? "Someone";
  const isMine = post.author_id === session.user.id;
  const isRemoved = !!post.removed_at;
  const reactionChips = REACTION_KINDS.filter((r) => reactions[r.kind]);

  return (
    <>
      <Navbar active="feed" />
      <div className="k-page">
        <Link href="/feed" className="k-back" style={{ marginBottom: "1.5rem", display: "inline-flex" }}>← Back to feed</Link>

        <article className="k-card" style={{ marginBottom: "1.5rem" }}>
          {/* Author row */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", marginBottom: "1rem" }}>
            <Link href={`/people/${post.author_id}`} style={{ flexShrink: 0 }}>
              {post.author_avatar ? (
                <Image src={post.author_avatar} alt="" width={40} height={40} style={{ borderRadius: "999px" }} />
              ) : (
                <div className="k-avatar-fallback" style={{ width: 40, height: 40, fontSize: "0.95rem" }}>{authorName.charAt(0).toUpperCase()}</div>
              )}
            </Link>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                <Link href={`/people/${post.author_id}`} style={{ fontWeight: 600, color: "var(--text-primary)", textDecoration: "none", fontSize: "0.9rem" }}>
                  {authorName}
                </Link>
                <VerifiedBadge verified={post.author_is_verified} />
                {post.vattam_tags?.map((v) => (
                  <Link
                    key={v.id}
                    href={`/discovery/${v.slug}`}
                    style={{
                      fontSize: "0.72rem", fontWeight: 500, color: "var(--teal)", textDecoration: "none",
                      border: "1px solid rgba(13,148,136,0.3)", borderRadius: "999px",
                      padding: "0.05rem 0.45rem", background: "rgba(13,148,136,0.06)", whiteSpace: "nowrap",
                    }}
                  >
                    {v.emoji} {v.name}
                  </Link>
                ))}
              </div>
              <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{timeAgo(post.created_at)}</span>
            </div>
            <PostMenu
              postId={post.id}
              currentBody={post.body}
              currentVattamTags={post.vattam_tags ?? []}
              allVattams={allVattams}
              myVattamIds={myVattamMemberships.map((m) => m.vattam_id)}
              isMine={isMine}
            />
          </div>

          {/* Body */}
          {isRemoved && <RemovedContentBanner targetType="post" targetId={post.id} reason={post.removed_reason} />}
          <div style={isRemoved ? { opacity: 0.55, marginTop: "0.85rem" } : undefined}>
            {HTML_RE.test(post.body) ? (
              <div className="k-post-body" dangerouslySetInnerHTML={{ __html: sanitizePostHtml(post.body) }} />
            ) : (
              <p style={{ whiteSpace: "pre-wrap", fontSize: "0.925rem", lineHeight: 1.7, color: "var(--text-primary)", margin: 0 }}>
                {linkify(post.body)}
              </p>
            )}
          </div>

          <hr className="k-divider" style={{ margin: "0.85rem 0" }} />

          {/* Reaction summary + bar + share */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
            {reactionChips.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {reactionChips.map((r) => (
                  <span key={r.kind} style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                    {r.emoji} {reactions[r.kind]}
                  </span>
                ))}
              </div>
            )}
            <ReactionBar postId={post.id} reactionCount={post.reaction_count} myReaction={post.my_reaction} />
            <ShareButton postId={post.id} />
          </div>
        </article>

        <section>
          <h2 className="k-section-title" style={{ marginBottom: "1rem" }}>
            {comments.length === 0 ? "Comments" : `${comments.length} comment${comments.length === 1 ? "" : "s"}`}
          </h2>
          <CommentComposer postId={post.id} />
          <ul style={{ display: "flex", flexDirection: "column", gap: "1rem", marginTop: "1.25rem", listStyle: "none", padding: 0 }}>
            {comments.map((c) => {
              const cName = c.author?.display_name ?? "Someone";
              const mine = c.author_id === session.user.id;
              const cRemoved = !!c.removed_at;
              return (
                <li key={c.id} style={{ display: "flex", gap: "0.65rem" }}>
                  <Link href={`/people/${c.author_id}`} style={{ flexShrink: 0 }}>
                    {c.author?.avatar_url ? (
                      <Image src={c.author.avatar_url} alt="" width={34} height={34} style={{ borderRadius: "999px" }} />
                    ) : (
                      <div className="k-avatar-fallback" style={{ width: 34, height: 34, fontSize: "0.8rem" }}>{cName.charAt(0).toUpperCase()}</div>
                    )}
                  </Link>
                  <div style={{ flex: 1, background: "var(--surface)", borderRadius: "10px", padding: "0.6rem 0.85rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.2rem" }}>
                      <Link href={`/people/${c.author_id}`} style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", textDecoration: "none" }}>{cName}</Link><VerifiedBadge verified={c.author?.is_verified ?? false} />
                      <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{timeAgo(c.created_at)}</span>
                      {mine && !cRemoved && <DeleteCommentButton commentId={c.id} postId={post.id} />}
                      {!mine && <ReportButton targetType="comment" targetId={c.id} label="" />}
                    </div>
                    {cRemoved && (
                      <div style={{ marginBottom: "0.5rem" }}>
                        <RemovedContentBanner targetType="comment" targetId={c.id} reason={c.removed_reason} />
                      </div>
                    )}
                    <div style={cRemoved ? { opacity: 0.55 } : undefined}>
                      {HTML_RE.test(c.body) ? (
                        <div className="k-post-body" style={{ fontSize: "0.875rem" }} dangerouslySetInnerHTML={{ __html: renderMentions(sanitizePostHtml(c.body)) }} />
                      ) : (
                        <p style={{ whiteSpace: "pre-wrap", fontSize: "0.875rem", color: "var(--text-primary)", margin: 0 }}>{linkify(c.body)}</p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <BottomNav active="feed" />
    </>
  );
}

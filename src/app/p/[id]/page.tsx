import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublicPost } from "@/features/posts/queries";
import { sanitizePostHtml, HTML_RE } from "@/lib/sanitize";
import { linkify } from "@/features/posts/linkify";
import { timeAgo } from "@/lib/time";
import { REACTION_KINDS } from "@/lib/types/posts";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const post = await getPublicPost(id);
  if (!post) return { title: "Post not found — Kaenmai" };

  const snippet = post.body.replace(/<[^>]*>/g, "").slice(0, 120);
  const author = post.author_name ?? "Someone";

  return {
    title: `${author} on Kaenmai`,
    description: snippet || "Shared on Kaenmai — Follow broadly. Connect meaningfully.",
    openGraph: {
      title: `${author} on Kaenmai`,
      description: snippet || "Shared on Kaenmai — Follow broadly. Connect meaningfully.",
      url: `/p/${id}`,
      siteName: "Kaenmai",
      type: "article",
    },
    twitter: {
      card: "summary",
      title: `${author} on Kaenmai`,
      description: snippet || "Shared on Kaenmai — Follow broadly. Connect meaningfully.",
    },
  };
}

export default async function PublicPostPage({ params }: Props) {
  const { id } = await params;
  const post = await getPublicPost(id);
  if (!post) notFound();

  const authorName = post.author_name ?? "Someone";
  const reactionChips = REACTION_KINDS.filter((r) => post.reaction_summary[r.kind]);

  return (
    <>
      {/* Minimal public navbar */}
      <nav className="k-public-navbar">
        <div className="k-public-navbar-inner">
          <Link href="/" className="k-logo">
            <Image src="/logo-white.png" alt="Kaenmai" width={36} height={36} style={{ flexShrink: 0 }} />
            <span>
              <span className="k-logo-text">Kaenmai</span>
              <span className="k-logo-ta" lang="ta">கேண்மை</span>
            </span>
          </Link>
          <Link href="/login" className="k-btn-primary" style={{ height: 36, fontSize: "0.82rem", padding: "0 1rem" }}>
            Join Kaenmai
          </Link>
        </div>
      </nav>

      <div style={{ maxWidth: 680, margin: "0 auto", padding: "2.5rem 1.5rem 4rem" }}>

        {/* Post card (read-only) */}
        <article className="k-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          {/* Author row */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
            {post.author_avatar ? (
              <Image src={post.author_avatar} alt="" width={40} height={40} style={{ borderRadius: "999px", flexShrink: 0 }} />
            ) : (
              <div className="k-avatar-fallback" style={{ width: 40, height: 40, fontSize: "0.95rem", flexShrink: 0 }}>
                {authorName.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.9rem" }}>{authorName}</span>
              <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: "0.05rem 0 0" }}>
                {timeAgo(post.created_at)}
              </p>
            </div>
          </div>

          {/* Body */}
          {HTML_RE.test(post.body) ? (
            <div className="k-post-body" dangerouslySetInnerHTML={{ __html: sanitizePostHtml(post.body) }} />
          ) : (
            <p style={{ whiteSpace: "pre-wrap", fontSize: "0.925rem", lineHeight: 1.7, color: "var(--text-primary)", margin: 0 }}>
              {linkify(post.body)}
            </p>
          )}

          <hr className="k-divider" />

          {/* Reaction counts (read-only) + comment count */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
              {reactionChips.length > 0 ? (
                reactionChips.map((r) => (
                  <span key={r.kind} className="k-reaction-readonly">
                    {r.emoji} {post.reaction_summary[r.kind]}
                  </span>
                ))
              ) : (
                <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>No reactions yet</span>
              )}
            </div>
            {post.comment_count > 0 && (
              <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                {post.comment_count} comment{post.comment_count === 1 ? "" : "s"}
              </span>
            )}
          </div>
        </article>

        {/* Join banner */}
        <div className="k-join-banner">
          <p>
            <strong>Join Kaenmai</strong> to connect with {authorName} and people from your shared past.
          </p>
          <p style={{ fontSize: "0.82rem" }}>
            React, comment, and build meaningful connections with people who share your history.
          </p>
          <Link href="/login" className="k-btn-primary" style={{ height: 44, fontSize: "0.9rem", padding: "0 1.75rem" }}>
            Get started — it&rsquo;s free
          </Link>
          <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0 }}>
            Already a member?{" "}
            <Link href="/login" style={{ color: "var(--teal)", textDecoration: "none", fontWeight: 500 }}>Sign in</Link>
          </p>
        </div>
      </div>
    </>
  );
}

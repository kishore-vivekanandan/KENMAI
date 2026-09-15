import Image from "next/image";
import Link from "next/link";
import { sanitizePostHtml, HTML_RE, renderMentions } from "@/lib/sanitize";
import { timeAgo } from "@/lib/time";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";
import { MatchBadge } from "@/features/discovery/match-badge";
import type { KalamPost, PostIntent } from "@/lib/types/vattam";

const INTENT_LABEL: Record<PostIntent, string> = {
  ask: "Ask",
  offer: "Offer",
  share: "Share",
};

// Distinct tints per intent so the surface reads as "who needs / who offers".
const INTENT_STYLE: Record<PostIntent, { bg: string; fg: string }> = {
  ask:   { bg: "rgba(217,119,6,0.12)",  fg: "#b45309" }, // amber — a request
  offer: { bg: "rgba(13,148,136,0.14)", fg: "var(--teal)" }, // teal — help offered
  share: { bg: "rgba(100,116,139,0.14)", fg: "#475569" }, // slate — a resource
};

/**
 * A Kalam post: leads with the author's affiliation context ("you both worked
 * at SAP") and an intent chip, then the body. This framing keeps the surface
 * people-and-intent-first rather than a content wall.
 */
export function KalamPostCard({ post }: { post: KalamPost }) {
  const name = post.author_name ?? "Someone";
  const shared = post.author_shared_org_names ?? [];
  const intent = post.intent;
  const bodyHtml = HTML_RE.test(post.body)
    ? renderMentions(sanitizePostHtml(post.body))
    : renderMentions(post.body);

  return (
    <Link href={`/feed/${post.id}`} className="k-card k-card-link" style={{ display: "block" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.5rem" }}>
        {post.author_avatar ? (
          <Image src={post.author_avatar} alt="" width={32} height={32} style={{ borderRadius: "999px", objectFit: "cover", flexShrink: 0 }} />
        ) : (
          <span className="k-avatar-fallback" style={{ width: 32, height: 32, fontSize: "0.8rem", flexShrink: 0 }}>
            {name.charAt(0).toUpperCase()}
          </span>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>{name}<VerifiedBadge verified={post.author_is_verified} /><MatchBadge show={post.match_score >= 10} label="Their intent matches yours" /></p>
          {shared.length > 0 && (
            <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: 0 }}>
              You both share {shared.slice(0, 3).join(" · ")}
            </p>
          )}
        </div>
        {intent && (
          <span
            style={{
              fontSize: "0.7rem", fontWeight: 700, borderRadius: 999, padding: "0.15rem 0.55rem",
              background: INTENT_STYLE[intent].bg, color: INTENT_STYLE[intent].fg, flexShrink: 0,
            }}
          >
            {INTENT_LABEL[intent]}
          </span>
        )}
      </div>

      <div className="k-post-body" style={{ fontSize: "0.9rem" }} dangerouslySetInnerHTML={{ __html: bodyHtml }} />

      <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: "0.6rem 0 0" }}>
        {timeAgo(post.created_at)}
        {post.comment_count > 0 && ` · ${post.comment_count} comment${post.comment_count === 1 ? "" : "s"}`}
        {post.reaction_count > 0 && ` · ${post.reaction_count} reaction${post.reaction_count === 1 ? "" : "s"}`}
      </p>
    </Link>
  );
}

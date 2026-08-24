"use client";

import Image from "next/image";
import Link from "next/link";
import type { SearchResults } from "@/lib/types/search";

export function TypeaheadResults({
  results,
  query,
  onClose,
}: {
  results: SearchResults;
  query: string;
  onClose: () => void;
}) {
  const hasAny =
    results.people.length > 0 ||
    results.posts.length > 0 ||
    results.orgs.length > 0 ||
    results.vattams.length > 0;

  if (!hasAny) {
    return (
      <div className="k-typeahead">
        <p style={{ padding: "1rem", fontSize: "0.82rem", color: "var(--text-muted)", textAlign: "center" }}>
          No results for &ldquo;{query}&rdquo;
        </p>
      </div>
    );
  }

  const enc = encodeURIComponent(query);

  return (
    <div className="k-typeahead">
      {/* Vattams */}
      {results.vattams.length > 0 && (
        <div>
          <p className="k-typeahead-section-label">Vattams</p>
          {results.vattams.map((v) => (
            <Link key={v.id} href={`/discovery/${v.slug}`} className="k-typeahead-item" onClick={onClose}>
              <span style={{ fontSize: "1.1rem", lineHeight: 1, flexShrink: 0 }}>{v.emoji}</span>
              <div style={{ minWidth: 0 }}>
                <span style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--text-primary)" }}>{v.name}</span>
                <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginLeft: "0.4rem" }}>
                  {v.member_count} {v.member_count === 1 ? "member" : "members"}
                </span>
              </div>
            </Link>
          ))}
          <Link href={`/search?q=${enc}&section=vattams`} className="k-typeahead-see-all" onClick={onClose}>
            See all Vattams →
          </Link>
        </div>
      )}

      {/* People */}
      {results.people.length > 0 && (
        <div>
          <p className="k-typeahead-section-label">People</p>
          {results.people.map((p) => {
            const name = p.display_name ?? "Someone";
            return (
              <Link key={p.profile_id} href={`/people/${p.profile_id}`} className="k-typeahead-item" onClick={onClose}>
                {p.avatar_url ? (
                  <Image src={p.avatar_url} alt="" width={28} height={28} style={{ borderRadius: "999px", flexShrink: 0 }} />
                ) : (
                  <div className="k-avatar-fallback" style={{ width: 28, height: 28, fontSize: "0.7rem", flexShrink: 0 }}>
                    {name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div style={{ minWidth: 0 }}>
                  <span style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--text-primary)" }}>{name}</span>
                  {p.shared_org_names[0] && (
                    <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginLeft: "0.4rem" }}>
                      {p.shared_org_names[0]}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
          <Link href={`/search?q=${enc}`} className="k-typeahead-see-all" onClick={onClose}>
            See all people →
          </Link>
        </div>
      )}

      {/* Posts */}
      {results.posts.length > 0 && (
        <div>
          <p className="k-typeahead-section-label">Posts</p>
          {results.posts.map((p) => {
            const plainBody = p.body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
            return (
            <Link key={p.id} href={`/feed/${p.id}`} className="k-typeahead-item" onClick={onClose}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden>
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
              <div style={{ minWidth: 0 }}>
                <span style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginRight: "0.3rem" }}>
                  {p.author_name ?? "Someone"}:
                </span>
                <span style={{ fontSize: "0.82rem", color: "var(--text-primary)" }}>
                  {plainBody.slice(0, 60)}{plainBody.length > 60 ? "…" : ""}
                </span>
              </div>
            </Link>
            );
          })}
          <Link href={`/search?q=${enc}&section=posts`} className="k-typeahead-see-all" onClick={onClose}>
            See all posts →
          </Link>
        </div>
      )}

      {/* Orgs */}
      {results.orgs.length > 0 && (
        <div>
          <p className="k-typeahead-section-label">Organizations</p>
          {results.orgs.map((o) => (
            <Link key={o.organization_id} href={`/search?q=${enc}&section=orgs`} className="k-typeahead-item" onClick={onClose}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden>
                <rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
              </svg>
              <div style={{ minWidth: 0 }}>
                <span style={{ fontWeight: 600, fontSize: "0.85rem", color: "var(--text-primary)" }}>{o.organization_name}</span>
                <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginLeft: "0.4rem" }}>
                  {o.member_count} peer{o.member_count !== 1 ? "s" : ""}
                </span>
              </div>
            </Link>
          ))}
          <Link href={`/search?q=${enc}&section=orgs`} className="k-typeahead-see-all" onClick={onClose}>
            See all organizations →
          </Link>
        </div>
      )}
    </div>
  );
}

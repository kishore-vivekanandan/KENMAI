import Image from "next/image";
import Link from "next/link";
import { OrgChip } from "@/features/discovery/org-chip";
import type { SearchPeopleResult } from "@/lib/types/search";
import { resolvePresence } from "@/lib/presence";
import { PresenceDot } from "@/features/profiles/presence-dot";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";

export function PeopleResults({
  people,
  viewerPresenceEnabled = true,
  now = Date.now(), // eslint-disable-line react-hooks/purity
}: {
  people: SearchPeopleResult[];
  viewerPresenceEnabled?: boolean;
  now?: number;
}) {
  if (people.length === 0) {
    return <p className="k-search-empty-section">No people found matching your search.</p>;
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
      {people.map((p) => {
        const name = p.display_name ?? "Someone";
        const presence = resolvePresence(viewerPresenceEnabled, p.presence_enabled, p.last_active_at, now);
        return (
          <Link
            key={p.profile_id}
            href={`/people/${p.profile_id}`}
            className="k-card k-card-link"
            style={{ display: "flex", alignItems: "flex-start", gap: "0.85rem", textDecoration: "none" }}
          >
            <span className="k-avatar-wrap">
              {p.avatar_url ? (
                <Image src={p.avatar_url} alt="" width={44} height={44} style={{ borderRadius: "999px", flexShrink: 0 }} />
              ) : (
                <div className="k-avatar-fallback" style={{ width: 44, height: 44, fontSize: "1rem", flexShrink: 0 }}>
                  {name.charAt(0).toUpperCase()}
                </div>
              )}
              <PresenceDot state={presence} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.9rem" }}>{name}</span><VerifiedBadge verified={p.is_verified} />
              {p.headline && (
                <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", margin: "0.1rem 0 0.4rem" }}>{p.headline}</p>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                {p.shared_org_names.map((n) => <OrgChip key={n} name={n} />)}
              </div>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 4 }} aria-hidden><path d="M9 18l6-6-6-6"/></svg>
          </Link>
        );
      })}
    </div>
  );
}

import Image from "next/image";
import Link from "next/link";
import type { VattamPerson, AvailabilityKind } from "@/lib/types/vattam";
import type { PresenceState } from "@/lib/presence";
import { PresenceDot } from "@/features/profiles/presence-dot";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";

const AVAILABILITY_LABEL: Record<AvailabilityKind, string> = {
  questions:   "Happy to answer questions",
  mentorship:  "Open to mentorship",
  coffee_chat: "Coffee chat",
};

export function VattamPersonCard({
  person,
  presence = null,
}: {
  person: VattamPerson;
  presence?: PresenceState | null;
}) {
  const name = person.display_name ?? "Someone";
  const sharedItems = [
    ...person.shared_org_names,
    ...person.shared_vattam_names,
  ];

  return (
    <div className="k-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
      <Link
        href={`/people/${person.profile_id}`}
        style={{ display: "flex", alignItems: "flex-start", gap: "0.85rem", textDecoration: "none" }}
      >
        <span className="k-avatar-wrap">
          {person.avatar_url ? (
            <Image src={person.avatar_url} alt="" width={48} height={48} style={{ borderRadius: "999px", flexShrink: 0 }} />
          ) : (
            <div className="k-avatar-fallback" style={{ width: 48, height: 48, fontSize: "1.1rem", flexShrink: 0 }}>
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <PresenceDot state={presence} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.95rem" }}>{name}</span><VerifiedBadge verified={person.is_verified} />
          {person.headline && (
            <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: "0.1rem 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {person.headline}
            </p>
          )}
        </div>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: "0.2rem" }} aria-hidden>
          <path d="M9 18l6-6-6-6" />
        </svg>
      </Link>

      {sharedItems.length > 0 && (
        <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
          <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>You both share </span>
          {sharedItems.map((item, i) => (
            <span key={item}>
              {i > 0 && <span style={{ color: "var(--text-muted)" }}> · </span>}
              <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{item}</span>
            </span>
          ))}
        </p>
      )}

      {person.can_help_with.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          {person.can_help_with.map((item) => (
            <span key={item} className="k-chip" style={{ background: "rgba(13,148,136,0.06)", color: "var(--teal)", fontSize: "0.72rem" }}>
              {item}
            </span>
          ))}
        </div>
      )}

      {person.availability.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          {person.availability.map((a) => (
            <span key={a} style={{ fontSize: "0.7rem", fontWeight: 500, color: "var(--text-secondary)", border: "1px solid var(--card-border)", borderRadius: "999px", padding: "0.1rem 0.5rem", background: "var(--surface)" }}>
              {AVAILABILITY_LABEL[a as AvailabilityKind]}
            </span>
          ))}
        </div>
      )}

      {person.want_to_learn && (
        <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
          <span style={{ color: "var(--text-muted)", fontWeight: 500 }}>Wants to learn </span>
          <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{person.want_to_learn}</span>
        </p>
      )}
    </div>
  );
}

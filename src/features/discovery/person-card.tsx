import Image from "next/image";
import Link from "next/link";
import { OrgChip } from "./org-chip";
import { SkillChip } from "./skill-chip";
import { MatchBadge } from "./match-badge";
import type { SharedPerson } from "@/lib/types/discovery";
import type { PresenceState } from "@/lib/presence";
import { PresenceDot } from "@/features/profiles/presence-dot";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";

export function PersonCard({
  person,
  presence = null,
}: {
  person: SharedPerson;
  presence?: PresenceState | null;
}) {
  const name = person.display_name ?? "Someone";
  const hasValueSignal = person.matching_skills.length > 0 || person.matching_topics.length > 0;

  return (
    <Link
      href={`/people/${person.profile_id}`}
      className="k-card k-card-link"
      style={{ display: "flex", alignItems: "flex-start", gap: "0.85rem", textDecoration: "none" }}
    >
      <span className="k-avatar-wrap">
        {person.avatar_url ? (
          <Image
            src={person.avatar_url}
            alt=""
            width={48}
            height={48}
            style={{ borderRadius: "999px", flexShrink: 0 }}
          />
        ) : (
          <div className="k-avatar-fallback" style={{ width: 48, height: 48, fontSize: "1.1rem", flexShrink: 0 }}>
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <PresenceDot state={presence} />
      </span>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ marginBottom: "0.4rem" }}>
          <span style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: "0.95rem" }}>{name}</span>
          <VerifiedBadge verified={person.is_verified} />
          <MatchBadge
            show={hasValueSignal}
            label={
              person.matching_skills.length > 0 && person.matching_topics.length > 0
                ? "Their skills and learning goals align with your interests"
                : person.matching_topics.length > 0
                  ? "Their learning goals align with your interests"
                  : "Their skills align with your interests"
            }
          />
          {person.headline && (
            <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: "0.1rem 0 0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {person.headline}
            </p>
          )}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          {person.matching_skills.map((skill) => (
            <SkillChip key={skill} skill={skill} />
          ))}
          {person.matching_topics.map((topic) => (
            <SkillChip key={topic} skill={topic} />
          ))}
          {person.shared_vattam_names.map((vattam) => (
            <span key={vattam} className="k-chip k-chip-vattam">{vattam}</span>
          ))}
          {person.shared_org_names.map((orgName) => (
            <OrgChip key={orgName} name={orgName} />
          ))}
        </div>
      </div>

      {/* Arrow hint */}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: "0.2rem" }} aria-hidden>
        <path d="M9 18l6-6-6-6"/>
      </svg>
    </Link>
  );
}

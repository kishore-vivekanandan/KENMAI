import Image from "next/image";
import Link from "next/link";
import { OrgChip } from "@/features/discovery/org-chip";
import type { VattamPerson, AvailabilityKind } from "@/lib/types/vattam";

const AVAILABILITY_LABEL: Record<AvailabilityKind, string> = {
  questions:   "Happy to answer questions",
  mentorship:  "Open to mentorship",
  coffee_chat: "Coffee chat",
};

export function VattamPersonCard({ person }: { person: VattamPerson }) {
  const name = person.display_name ?? "Someone";

  return (
    <div
      className="k-card"
      style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}
    >
      <Link
        href={`/people/${person.profile_id}`}
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: "0.85rem",
          textDecoration: "none",
        }}
      >
        {person.avatar_url ? (
          <Image
            src={person.avatar_url}
            alt=""
            width={48}
            height={48}
            style={{ borderRadius: "999px", flexShrink: 0 }}
          />
        ) : (
          <div
            className="k-avatar-fallback"
            style={{ width: 48, height: 48, fontSize: "1.1rem", flexShrink: 0 }}
          >
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <span
            style={{
              fontWeight: 600,
              color: "var(--text-primary)",
              fontSize: "0.95rem",
            }}
          >
            {name}
          </span>
          {person.headline && (
            <p
              style={{
                fontSize: "0.82rem",
                color: "var(--text-secondary)",
                margin: "0.1rem 0 0",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {person.headline}
            </p>
          )}
        </div>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--text-muted)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ flexShrink: 0, marginTop: "0.2rem" }}
          aria-hidden
        >
          <path d="M9 18l6-6-6-6" />
        </svg>
      </Link>

      {person.shared_org_names.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          {person.shared_org_names.map((orgName) => (
            <OrgChip key={orgName} name={orgName} />
          ))}
        </div>
      )}

      {person.can_help_with.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          {person.can_help_with.map((item) => (
            <span
              key={item}
              className="k-chip"
              style={{
                background: "rgba(13,148,136,0.06)",
                color: "var(--teal)",
                fontSize: "0.72rem",
              }}
            >
              {item}
            </span>
          ))}
        </div>
      )}

      {person.availability.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          {person.availability.map((a) => (
            <span
              key={a}
              style={{
                fontSize: "0.7rem",
                fontWeight: 500,
                color: "var(--text-secondary)",
                border: "1px solid var(--card-border)",
                borderRadius: "999px",
                padding: "0.1rem 0.5rem",
                background: "var(--surface)",
              }}
            >
              {AVAILABILITY_LABEL[a as AvailabilityKind]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

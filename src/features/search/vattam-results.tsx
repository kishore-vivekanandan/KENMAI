import Link from "next/link";
import type { SearchVattamResult } from "@/lib/types/search";

export function VattamResults({ vattams }: { vattams: SearchVattamResult[] }) {
  if (vattams.length === 0) {
    return (
      <p style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>
        No Vattams found.
      </p>
    );
  }

  return (
    <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
      {vattams.map((v) => (
        <Link
          key={v.id}
          href={`/discovery/${v.slug}`}
          className="k-card k-card-link"
          style={{ display: "flex", flexDirection: "column", gap: "0.4rem", textDecoration: "none" }}
        >
          <div style={{ fontSize: "1.5rem", lineHeight: 1 }}>{v.emoji}</div>
          <span style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--text-primary)" }}>
            {v.name}
          </span>
          {v.description && (
            <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.5,
                        overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical" }}>
              {v.description}
            </p>
          )}
          <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", margin: 0 }}>
            {v.member_count} {v.member_count === 1 ? "member" : "members"}
          </p>
        </Link>
      ))}
    </div>
  );
}

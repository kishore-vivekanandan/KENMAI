"use client";

import Link from "next/link";
import type { VattamWithCount } from "@/lib/types/vattam";

export function VattamCard({
  vattam,
  isJoined,
}: {
  vattam: VattamWithCount;
  isJoined: boolean;
}) {
  return (
    <Link
      href={`/discovery/${vattam.slug}`}
      className="k-card k-card-link"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.5rem",
        position: "relative",
        textDecoration: "none",
      }}
    >
      {isJoined && (
        <span
          className="k-chip"
          style={{
            position: "absolute",
            top: "0.85rem",
            right: "0.85rem",
            fontSize: "0.68rem",
          }}
        >
          Joined
        </span>
      )}
      <div style={{ fontSize: "1.75rem", lineHeight: 1 }}>{vattam.emoji}</div>
      <div>
        <span
          style={{
            fontWeight: 700,
            fontSize: "1rem",
            color: "var(--text-primary)",
          }}
        >
          {vattam.name}
        </span>
        {vattam.description && (
          <p
            style={{
              fontSize: "0.82rem",
              color: "var(--text-secondary)",
              margin: "0.2rem 0 0",
              lineHeight: 1.5,
            }}
          >
            {vattam.description}
          </p>
        )}
      </div>
      <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0 }}>
        {vattam.member_count === 0
          ? "Be the first to join"
          : `${vattam.member_count} ${vattam.member_count === 1 ? "member" : "members"}`}
      </p>
    </Link>
  );
}

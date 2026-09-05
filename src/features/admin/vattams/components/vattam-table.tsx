"use client";

import React from "react";
import { Vattam } from "../vattamActions";

interface VattamTableProps {
  vattams: Vattam[];
  onEdit: (vattam: Vattam) => void;
  onDelete: (id: string) => void;
}

export function VattamTable({ vattams, onEdit, onDelete }: VattamTableProps) {
  if (vattams.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>
        No Vattams found. Create your first one to get started!
      </div>
    );
  }

  return (
    <div className="k-card" style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "600px" }}>
        <thead>
          <tr style={{ borderBottom: "1px solid var(--card-border)", textAlign: "left" }}>
            <th style={{ padding: "1rem" }}>Name</th>
            <th style={{ padding: "1rem" }}>Slug</th>
            <th style={{ padding: "1rem" }}>Topics</th>
            <th style={{ padding: "1rem", textAlign: "right" }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {vattams.map((vattam) => (
            <tr
              key={vattam.id}
              style={{ borderBottom: "1px solid var(--card-border)", transition: "background 0.2s" }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--surface-hover)")}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
            >
              <td style={{ padding: "1rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <span style={{ fontSize: "1.5rem", lineHeight: 1 }}>{vattam.emoji}</span>
                  <span style={{ fontWeight: "600", color: "var(--text-primary)" }}>{vattam.name}</span>
                </div>
              </td>
              <td style={{ padding: "1rem", color: "var(--text-secondary)", fontSize: "0.85rem" }}>
                /{vattam.slug}
              </td>
              <td style={{ padding: "1rem" }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.25rem" }}>
                  {vattam.topics.length > 0 ? (
                    vattam.topics.map((t) => (
                      <span
                        key={t}
                        style={{
                          fontSize: "0.75rem",
                          padding: "0.1rem 0.4rem",
                          borderRadius: "var(--radius)",
                          backgroundColor: "var(--surface)",
                          border: "1px solid var(--card-border)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {t}
                      </span>
                    ))
                  ) : (
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontStyle: "italic" }}>
                      None
                    </span>
                  )}
                </div>
              </td>
              <td style={{ padding: "1rem", textAlign: "right" }}>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
                  <button
                    onClick={() => onEdit(vattam)}
                    className="k-btn-ghost"
                    style={{ padding: "0.4rem 0.75rem", fontSize: "0.85rem" }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => onDelete(vattam.id)}
                    className="k-btn-ghost"
                    style={{
                      padding: "0.4rem 0.75rem",
                      fontSize: "0.85rem",
                      color: "var(--error)",
                    }}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

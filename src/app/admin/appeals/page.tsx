import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import { Fragment } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { resolveAppeal } from "./actions";
import { timeAgo } from "@/lib/time";

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  pending:   { label: "Pending",   color: "#f59e0b" },
  approved:  { label: "Approved",  color: "#10b981" },
  rejected:  { label: "Rejected",  color: "#ef4444" },
};

export default async function AdminAppealsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.id !== process.env.KAENMAI_ADMIN_PROFILE_ID) notFound();

  const supabase = createClient();

  const { data: appeals } = await supabase
    .from("appeals")
    .select("*, target_type, target_id")
    .order("status", { ascending: true })
    .order("created_at", { ascending: false });

  if (!appeals) {
    return (
      <div className="k-empty">
        <p>No appeals found.</p>
      </div>
    );
  }

  return (
    <>
      <h2 className="k-section-title" style={{ marginBottom: "0.75rem" }}>Appeals</h2>

      <div className="k-card" style={{ padding: 0, overflow: "hidden" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--card-border)", background: "var(--surface)" }}>
              {["Requester", "Type", "Target", "Reason", "When", "Status", "Actions"].map((h) => (
                <th key={h} style={{ padding: "0.65rem 0.85rem", textAlign: "left", fontWeight: 600, color: "var(--text-muted)", fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {appeals.map((a, i) => {
              const st = STATUS_LABEL[a.status] ?? STATUS_LABEL.pending;
              const targetHref = a.target_type === "post" ? `/feed/${a.target_id}`
                : a.target_type === "comment" ? `/feed`
                : `/people/${a.target_id}`;
              
              return (
                <Fragment key={a.id}>
                  <tr style={{ borderBottom: i < appeals.length - 1 ? "1px solid var(--card-border)" : "none", background: a.status === "pending" ? "rgba(245,158,11,0.03)" : "transparent" }}>
                    <td style={{ padding: "0.65rem 0.85rem", whiteSpace: "nowrap" }}>
                      {a.requester_email}
                    </td>
                    <td style={{ padding: "0.65rem 0.85rem", fontWeight: 500, color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                      {a.target_type}
                    </td>
                    <td style={{ padding: "0.65rem 0.85rem" }}>
                      <Link href={targetHref} style={{ color: "var(--teal)", textDecoration: "none", fontFamily: "monospace", fontSize: "0.72rem" }} target="_blank">
                        {a.target_id.slice(0, 8)}…
                      </Link>
                    </td>
                    <td style={{ padding: "0.65rem 0.85rem", color: "var(--text-secondary)", maxWidth: 250, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {a.reason}
                    </td>
                    <td style={{ padding: "0.65rem 0.85rem", color: "var(--text-muted)", whiteSpace: "nowrap" }}>{a.created_at ? timeAgo(a.created_at) : ""}</td>
                    <td style={{ padding: "0.65rem 0.85rem" }}>
                      <span style={{ fontSize: "0.72rem", fontWeight: 600, color: st.color, background: `${st.color}18`, borderRadius: "999px", padding: "0.15rem 0.55rem", whiteSpace: "nowrap" }}>
                        {st.label}
                      </span>
                    </td>
                    <td style={{ padding: "0.65rem 0.85rem" }}>
                      <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                        {a.status === "pending" && (
                          <>
                            <form action={async () => { "use server"; await resolveAppeal(a.id, "approved"); }}>
                              <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "var(--teal)" }}>Approve</button>
                            </form>
                            <form action={async () => { "use server"; await resolveAppeal(a.id, "rejected"); }}>
                              <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "var(--text-muted)" }}>Reject</button>
                            </form>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
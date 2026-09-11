import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import { Fragment } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { updateReportStatus } from "@/features/reports/admin-actions";
import { removePostAsAdmin, removeCommentAsAdmin, restorePost, restoreComment, suspendUser, unsuspendUser } from "@/features/admin/moderation-actions";
import { timeAgo } from "@/lib/time";

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  pending:   { label: "Pending",   color: "#f59e0b" },
  reviewed:  { label: "Reviewed",  color: "#3b82f6" },
  actioned:  { label: "Actioned",  color: "#10b981" },
  dismissed: { label: "Dismissed", color: "#9ca3af" },
};

const ACTION_LABEL: Record<string, string> = {
  report_reviewed:  "Marked reviewed",
  report_actioned:  "Marked actioned",
  report_dismissed: "Dismissed",
  post_removed:     "Removed post",
  comment_removed:  "Removed comment",
  post_restored:    "Restored post",
  comment_restored: "Restored comment",
  user_suspended:   "Suspended user",
  user_unsuspended: "Unsuspended user",
  invite_added:     "Added invite",
  invite_removed:   "Removed invite",
  affiliation_seeded:   "Seeded verified root",
  affiliation_unseeded: "Unseeded verified root",
};

type ModerationActionRow = {
  id: string;
  actor_id: string | null;
  action: string;
  target_type: string;
  target_id: string;
  report_id: string | null;
  detail: string | null;
  created_at: string;
};

const REASON_LABEL: Record<string, string> = {
  spam:           "Spam",
  harassment:     "Harassment",
  misinformation: "Misinformation",
  inappropriate:  "Inappropriate",
  other:          "Other",
};

export default async function AdminReportsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.id !== process.env.KAENMAI_ADMIN_PROFILE_ID) notFound();

  const supabase = createClient();

  const [{ data: reports }, { count: pending }, { count: thisWeek }] = await Promise.all([
    supabase
      .from("reports")
      .select("id, target_type, target_id, reason, details, status, created_at, reporter:profiles!reports_reporter_id_fkey(display_name)")
      .order("status", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("reports").select("id", { count: "exact", head: true })
      // eslint-disable-next-line react-hooks/purity
      .gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
  ]);

  const { data: modActions } = await supabase
    .from("moderation_actions")
    .select("id, actor_id, action, target_type, target_id, report_id, detail, created_at")
    .order("created_at", { ascending: false })
    .limit(500);

  const actorIds = Array.from(
    new Set((modActions ?? []).map((a) => a.actor_id).filter((x): x is string => !!x)),
  );
  const { data: actorRows } = actorIds.length
    ? await supabase.from("profiles").select("id, display_name").in("id", actorIds)
    : { data: [] as { id: string; display_name: string | null }[] };
  const actorName = new Map<string, string>(
    (actorRows ?? []).map((p) => [p.id as string, (p.display_name as string | null) ?? "Admin"]),
  );

  const byReport = new Map<string, ModerationActionRow[]>();
  const byTarget = new Map<string, ModerationActionRow[]>();
  for (const a of (modActions ?? []) as ModerationActionRow[]) {
    if (a.report_id) {
      (byReport.get(a.report_id) ?? byReport.set(a.report_id, []).get(a.report_id)!).push(a);
    }
    const key = `${a.target_type}:${a.target_id}`;
    (byTarget.get(key) ?? byTarget.set(key, []).get(key)!).push(a);
  }
  function historyFor(reportId: string, targetType: string, targetId: string): ModerationActionRow[] {
    const seen = new Set<string>();
    const out: ModerationActionRow[] = [];
    for (const a of [...(byReport.get(reportId) ?? []), ...(byTarget.get(`${targetType}:${targetId}`) ?? [])]) {
      if (seen.has(a.id)) continue;
      seen.add(a.id);
      out.push(a);
    }
    return out.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }

  function isRemoved(history: ModerationActionRow[]): boolean {
    const last = history.find((a) => a.action === "post_removed" || a.action === "comment_removed" || a.action === "post_restored" || a.action === "comment_restored");
    return last?.action === "post_removed" || last?.action === "comment_removed";
  }
  function isSuspended(history: ModerationActionRow[]): boolean {
    const last = history.find((a) => a.action === "user_suspended" || a.action === "user_unsuspended");
    return last?.action === "user_suspended";
  }

  return (
    <>
      <h2 className="k-section-title" style={{ marginBottom: "0.75rem" }}>Reports</h2>

      <div style={{ display: "flex", gap: "1rem", marginBottom: "1.75rem", flexWrap: "wrap" }}>
        {[
          { label: "Pending review", value: pending ?? 0, color: "#f59e0b" },
          { label: "This week", value: thisWeek ?? 0, color: "var(--teal)" },
          { label: "Total", value: reports?.length ?? 0, color: "var(--text-muted)" },
        ].map((s) => (
          <div key={s.label} className="k-card" style={{ flex: 1, minWidth: 120, padding: "0.85rem 1rem" }}>
            <p style={{ fontSize: "1.5rem", fontWeight: 700, color: s.color, margin: 0, lineHeight: 1 }}>{s.value}</p>
            <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "0.25rem 0 0" }}>{s.label}</p>
          </div>
        ))}
      </div>

      {!reports || reports.length === 0 ? (
        <div className="k-empty"><p>No reports yet.</p></div>
      ) : (
        <div className="k-card" style={{ padding: 0, overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--card-border)", background: "var(--surface)" }}>
                {["Type", "Target", "Reason", "Details", "Reporter", "When", "Status", "Actions"].map((h) => (
                  <th key={h} style={{ padding: "0.65rem 0.85rem", textAlign: "left", fontWeight: 600, color: "var(--text-muted)", fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reports.map((r, i) => {
                const st = STATUS_LABEL[r.status] ?? STATUS_LABEL.pending;
                const reporter = (r.reporter as unknown as { display_name: string | null } | null)?.display_name ?? "Unknown";
                const targetHref = r.target_type === "post" ? `/feed/${r.target_id}`
                  : r.target_type === "comment" ? `/feed`
                  : `/people/${r.target_id}`;
                const history = historyFor(r.id, r.target_type, r.target_id);
                return (
                  <Fragment key={r.id}>
                    <tr style={{ borderBottom: history.length === 0 && i < reports.length - 1 ? "1px solid var(--card-border)" : "none", background: r.status === "pending" ? "rgba(245,158,11,0.03)" : "transparent" }}>
                      <td style={{ padding: "0.65rem 0.85rem", fontWeight: 500, color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                        {r.target_type}
                      </td>
                      <td style={{ padding: "0.65rem 0.85rem" }}>
                        <Link href={targetHref} style={{ color: "var(--teal)", textDecoration: "none", fontFamily: "monospace", fontSize: "0.72rem" }} target="_blank">
                          {r.target_id.slice(0, 8)}…
                        </Link>
                      </td>
                      <td style={{ padding: "0.65rem 0.85rem", whiteSpace: "nowrap" }}>
                        {REASON_LABEL[r.reason] ?? r.reason}
                      </td>
                      <td style={{ padding: "0.65rem 0.85rem", color: "var(--text-secondary)", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {r.details ?? <span style={{ color: "var(--text-muted)" }}>—</span>}
                      </td>
                      <td style={{ padding: "0.65rem 0.85rem", whiteSpace: "nowrap" }}>{reporter}</td>
                      <td style={{ padding: "0.65rem 0.85rem", color: "var(--text-muted)", whiteSpace: "nowrap" }}>{timeAgo(r.created_at)}</td>
                      <td style={{ padding: "0.65rem 0.85rem" }}>
                        <span style={{ fontSize: "0.72rem", fontWeight: 600, color: st.color, background: `${st.color}18`, borderRadius: "999px", padding: "0.15rem 0.55rem", whiteSpace: "nowrap" }}>
                          {st.label}
                        </span>
                      </td>
                      <td style={{ padding: "0.65rem 0.85rem" }}>
                        <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                          {r.status !== "reviewed" && (
                            <form action={async () => { "use server"; await updateReportStatus(r.id, "reviewed"); }}>
                              <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem" }}>Review</button>
                            </form>
                          )}
                          {r.status !== "actioned" && (
                            <form action={async () => { "use server"; await updateReportStatus(r.id, "actioned"); }}>
                              <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "var(--teal)" }}>Action</button>
                            </form>
                          )}
                          {r.status !== "dismissed" && (
                            <form action={async () => { "use server"; await updateReportStatus(r.id, "dismissed"); }}>
                              <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "var(--text-muted)" }}>Dismiss</button>
                            </form>
                          )}
                          {r.target_type === "post" && (
                            isRemoved(history) ? (
                              <form action={async () => { "use server"; await restorePost(r.target_id, r.id); }}>
                                <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "var(--teal)" }}>Restore post</button>
                              </form>
                            ) : (
                              <form action={async () => { "use server"; await removePostAsAdmin(r.target_id, r.id); }}>
                                <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "#ef4444" }}>Remove post</button>
                              </form>
                            )
                          )}
                          {r.target_type === "comment" && (
                            isRemoved(history) ? (
                              <form action={async () => { "use server"; await restoreComment(r.target_id, r.id); }}>
                                <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "var(--teal)" }}>Restore comment</button>
                              </form>
                            ) : (
                              <form action={async () => { "use server"; await removeCommentAsAdmin(r.target_id, r.id); }}>
                                <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "#ef4444" }}>Remove comment</button>
                              </form>
                            )
                          )}
                          {r.target_type === "user" && (
                            isSuspended(history) ? (
                              <form action={async () => { "use server"; await unsuspendUser(r.target_id); }}>
                                <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "var(--teal)" }}>Unsuspend user</button>
                              </form>
                            ) : (
                              <form action={async () => { "use server"; await suspendUser(r.target_id, r.id); }}>
                                <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "#ef4444" }}>Suspend user</button>
                              </form>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                    {history.length > 0 && (
                      <tr key={`${r.id}-history`} style={{ borderBottom: i < reports.length - 1 ? "1px solid var(--card-border)" : "none", background: r.status === "pending" ? "rgba(245,158,11,0.03)" : "transparent" }}>
                        <td colSpan={8} style={{ padding: "0 0.85rem 0.65rem" }}>
                          <details>
                            <summary style={{ cursor: "pointer", fontSize: "0.72rem", color: "var(--text-muted)", userSelect: "none" }}>
                              History ({history.length})
                            </summary>
                            <ul style={{ listStyle: "none", margin: "0.5rem 0 0", padding: 0, display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                              {history.map((a) => (
                                <li key={a.id} style={{ fontSize: "0.74rem", color: "var(--text-secondary)" }}>
                                  <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{ACTION_LABEL[a.action] ?? a.action}</span>
                                  {" — "}
                                  {a.actor_id ? (actorName.get(a.actor_id) ?? "Admin") : "System"}
                                  {" · "}
                                  <span style={{ color: "var(--text-muted)" }}>{timeAgo(a.created_at)}</span>
                                  {a.detail && <span style={{ color: "var(--text-muted)" }}> · {a.detail}</span>}
                                </li>
                              ))}
                            </ul>
                          </details>
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </>
    );
}

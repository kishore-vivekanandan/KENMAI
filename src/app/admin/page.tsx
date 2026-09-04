import { notFound, redirect } from "next/navigation";
import { Fragment } from "react";
import Link from "next/link";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { updateReportStatus } from "@/features/reports/admin-actions";
import { removePostAsAdmin, removeCommentAsAdmin, restorePost, restoreComment, suspendUser, unsuspendUser } from "@/features/admin/moderation-actions";
import { addInvite, removeInvite, listInvites } from "@/features/invites/admin-actions";
import { seedVerifiedRoot } from "@/features/admin/affiliation-trust-actions";
import { getProductMetrics } from "@/features/admin/metrics";
import { timeAgo } from "@/lib/time";
import { Navbar } from "@/components/navbar";

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  pending:   { label: "Pending",   color: "#f59e0b" },
  reviewed:  { label: "Reviewed",  color: "#3b82f6" },
  actioned:  { label: "Actioned",  color: "#10b981" },
  dismissed: { label: "Dismissed", color: "#9ca3af" },
};

// Human labels for moderation_actions.action, shown in the per-report history trail.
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

/** "43%" style share of total, or "—" when there's no denominator. */
function pct(n: number, total: number): string {
  if (total <= 0) return "—";
  return `${Math.round((n / total) * 100)}%`;
}

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  // Strict: 404 for everyone except the admin — don't reveal the route exists
  if (session.user.id !== process.env.KAENMAI_ADMIN_PROFILE_ID) notFound();

  const supabase = createClient();

  const [{ data: reports }, { count: pending }, { count: thisWeek }] = await Promise.all([
    supabase
      .from("reports")
      .select("id, target_type, target_id, reason, details, status, created_at, reporter:profiles!reports_reporter_id_fkey(display_name)")
      .order("status", { ascending: true }) // pending first (alphabetically p < r)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("reports").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("reports").select("id", { count: "exact", head: true })
      .gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
  ]);

  const invites = await listInvites();
  const metrics = await getProductMetrics();

  // Moderation audit trail for the visible reports. Fetch the recent actions and
  // group them per report — by report_id AND by target — so a content action
  // (e.g. post_removed) surfaces under any report about that same target.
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

  // Index actions by report_id and by `${target_type}:${target_id}`.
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

  // Current moderation state of a target, inferred from its most recent action
  // (history is newest-first). Drives whether we show Remove vs Restore, Suspend
  // vs Unsuspend. Only the actions matching this target type are considered.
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
      <Navbar />
      <div className="k-page" style={{ maxWidth: 900 }}>
        <h1 className="k-page-title" style={{ marginBottom: "0.25rem" }}>Admin</h1>
        <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1.75rem" }}>
          Reports dashboard — visible only to you.
        </p>

        {/* Product metrics — aggregated from existing data; no tracking/cookies. */}
        <h2 className="k-section-title" style={{ marginBottom: "0.75rem" }}>Product metrics</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "0.75rem", marginBottom: "1rem" }}>
          {[
            { label: "Users", value: metrics.totalUsers, sub: `+${metrics.newUsersThisWeek} this week` },
            { label: "Added an affiliation", value: `${metrics.usersWithAffiliation}/${metrics.totalUsers}`, sub: pct(metrics.usersWithAffiliation, metrics.totalUsers) },
            { label: "Posted", value: `${metrics.usersWhoPosted}/${metrics.totalUsers}`, sub: pct(metrics.usersWhoPosted, metrics.totalUsers) },
            { label: "In a Vattam", value: `${metrics.usersInAVattam}/${metrics.totalUsers}`, sub: pct(metrics.usersInAVattam, metrics.totalUsers) },
            { label: "Posts / week", value: metrics.postsThisWeek, sub: `${metrics.kalamPostsThisWeek} Kalam` },
            { label: "Messages / week", value: metrics.messagesThisWeek, sub: "" },
            { label: "Connections", value: metrics.totalConnections, sub: `${metrics.totalFollows} follows` },
            { label: "Affiliations", value: metrics.totalAffiliations, sub: "" },
          ].map((m) => (
            <div key={m.label} className="k-card" style={{ padding: "0.85rem 1rem" }}>
              <p style={{ fontSize: "1.4rem", fontWeight: 700, color: "var(--text-primary)", margin: 0, lineHeight: 1 }}>{m.value}</p>
              <p style={{ fontSize: "0.76rem", color: "var(--text-secondary)", margin: "0.3rem 0 0", fontWeight: 500 }}>{m.label}</p>
              {m.sub && <p style={{ fontSize: "0.7rem", color: "var(--text-muted)", margin: "0.1rem 0 0" }}>{m.sub}</p>}
            </div>
          ))}
        </div>
        {metrics.topVattams.length > 0 && (
          <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.5rem" }}>
            Top Vattams: {metrics.topVattams.map((v) => `${v.name} (${v.members})`).join(" · ")}
          </p>
        )}
        <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginBottom: "2rem", fontStyle: "italic" }}>
          Aggregate counts from existing data — no cookies, no per-user tracking. Retention/per-user funnels aren&rsquo;t measured by design.
        </p>

        <h2 className="k-section-title" style={{ marginBottom: "0.75rem" }}>Reports</h2>

        {/* Stats strip */}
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

        {/* Reports table */}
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
                    : r.target_type === "comment" ? `/feed` // comment — no direct link, link to feed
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
                          {/* Content actions — the actual moderation, gated by target type. */}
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

        {/* Verified roots (affiliation trust bootstrap) */}
        <div style={{ marginTop: "2.5rem" }}>
          <h2 className="k-page-title" style={{ fontSize: "1.15rem", marginBottom: "0.25rem" }}>Verified roots</h2>
          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1rem", maxWidth: 560 }}>
            Seed a member as a verified root for one organization: marks their
            affiliation community-verified and lets their vouches count toward
            promoting others. This bootstraps a cluster&rsquo;s web-of-trust — use it
            for people you personally know were there. Recorded in the audit log.
          </p>

          <form
            action={async (fd: FormData) => {
              "use server";
              await seedVerifiedRoot(
                (fd.get("profile_id") as string)?.trim() ?? "",
                (fd.get("organization_id") as string)?.trim() ?? "",
              );
            }}
            style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", maxWidth: 560 }}
          >
            <input name="profile_id" required placeholder="Member profile ID" className="k-input" style={{ flex: 1, minWidth: 200 }} />
            <input name="organization_id" required placeholder="Organization ID" className="k-input" style={{ flex: 1, minWidth: 200 }} />
            <button type="submit" className="k-btn-primary" style={{ whiteSpace: "nowrap" }}>Seed root</button>
          </form>
        </div>

        {/* Invite gate */}
        <div style={{ marginTop: "2.5rem" }}>
          <h2 className="k-page-title" style={{ fontSize: "1.15rem", marginBottom: "0.25rem" }}>Invite gate</h2>
          <p style={{ fontSize: "0.85rem", color: invites.length === 0 ? "#f59e0b" : "var(--text-muted)", marginBottom: "1rem" }}>
            {invites.length === 0
              ? "List is empty — access is OPEN to everyone. Add an email to lock it down."
              : `${invites.length} email${invites.length === 1 ? "" : "s"} allowed to sign in.`}
          </p>

          <form
            action={async (fd: FormData) => {
              "use server";
              await addInvite((fd.get("email") as string) ?? "");
            }}
            style={{ display: "flex", gap: "0.5rem", marginBottom: invites.length > 0 ? "1rem" : 0, maxWidth: 420 }}
          >
            <input
              name="email"
              type="email"
              required
              placeholder="name@example.com"
              className="k-input"
              style={{ flex: 1 }}
            />
            <button type="submit" className="k-btn-primary" style={{ whiteSpace: "nowrap" }}>Add</button>
          </form>

          {invites.length > 0 && (
            <div className="k-card" style={{ padding: 0, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--card-border)", background: "var(--surface)" }}>
                    {["Email", "Added", ""].map((h) => (
                      <th key={h || "actions"} style={{ padding: "0.65rem 0.85rem", textAlign: "left", fontWeight: 600, color: "var(--text-muted)", fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {invites.map((inv, i) => (
                    <tr key={inv.id} style={{ borderBottom: i < invites.length - 1 ? "1px solid var(--card-border)" : "none" }}>
                      <td style={{ padding: "0.65rem 0.85rem", color: "var(--text-primary)" }}>{inv.email}</td>
                      <td style={{ padding: "0.65rem 0.85rem", color: "var(--text-muted)", whiteSpace: "nowrap" }}>{timeAgo(inv.created_at)}</td>
                      <td style={{ padding: "0.65rem 0.85rem", textAlign: "right" }}>
                        <form action={async () => { "use server"; await removeInvite(inv.email); }}>
                          <button type="submit" className="k-btn-ghost" style={{ fontSize: "0.72rem", height: "26px", padding: "0 0.6rem", color: "#ef4444" }}>Remove</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

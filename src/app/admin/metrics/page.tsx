import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import { getProductMetrics } from "@/features/admin/metrics";

function pct(n: number, total: number): string {
  if (total <= 0) return "—";
  return `${Math.round((n / total) * 100)}%`;
}

export default async function AdminMetricsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.id !== process.env.KAENMAI_ADMIN_PROFILE_ID) notFound();

  const metrics = await getProductMetrics();

  return (
    <>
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
    </>
  );
}

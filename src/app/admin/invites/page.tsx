import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import { addInvite, removeInvite, listInvites } from "@/features/invites/admin-actions";
import { timeAgo } from "@/lib/time";

export default async function AdminInvitesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.id !== process.env.KAENMAI_ADMIN_PROFILE_ID) notFound();

  const invites = await listInvites();

  return (
    <>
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
                  <th key={h} style={{ padding: "0.65rem 0.85rem", textAlign: "left", fontWeight: 600, color: "var(--text-muted)", fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>{h}</th>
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
    </>
  );
}

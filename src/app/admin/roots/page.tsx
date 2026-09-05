import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import { VerifiedRootPicker } from "@/features/admin/verified-root-picker";

export default async function AdminRootsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.id !== process.env.KAENMAI_ADMIN_PROFILE_ID) notFound();

  return (
    <>
      <h2 className="k-page-title" style={{ fontSize: "1.15rem", marginBottom: "0.25rem" }}>Verified roots</h2>
      <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1rem", maxWidth: 560 }}>
        Find a member, then vouch one of their affiliations: it becomes
        community-verified (T1) and their vouches start counting toward
        confirming others. This bootstraps a cluster&rsquo;s web-of-trust — use it
        for people you personally know were there. Recorded in the audit log.
      </p>

      <VerifiedRootPicker />
    </>
  );
}

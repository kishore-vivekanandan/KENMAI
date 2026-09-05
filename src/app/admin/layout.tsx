import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { Navbar } from "@/components/navbar";
import { AdminTabs } from "@/components/admin/admin-tabs";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  // Strict: 404 for everyone except the admin
  if (session.user.id !== process.env.KAENMAI_ADMIN_PROFILE_ID) notFound();

  return (
    <>
      <Navbar />
      <div className="k-page" style={{ maxWidth: 900 }}>
        <h1 className="k-page-title" style={{ marginBottom: "0.25rem" }}>Admin</h1>
        <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1.75rem" }}>
          Management dashboard — visible only to you.
        </p>

        <AdminTabs />

        {children}
      </div>
    </>
  );
}

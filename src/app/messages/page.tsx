import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { guardDeletionPending } from "@/lib/guard-deletion";
import { guardAgeVerification } from "@/lib/guard-age";
import { getConversations } from "@/features/messaging/queries";
import { ConversationList } from "@/features/messaging/conversation-list";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";

export default async function MessagesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  await guardDeletionPending(session.user.id);
  await guardAgeVerification(session.user.id);

  const conversations = await getConversations(session.user.id);

  return (
    <>
      <Navbar />
      <div className="k-page">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.75rem" }}>
          <h1 className="k-page-title">Messages</h1>
          <Link href="/discovery" className="k-back">Find people →</Link>
        </div>
        <div className="k-card" style={{ padding: 0, overflow: "hidden" }}>
          <ConversationList conversations={conversations} />
        </div>
      </div>
      <BottomNav />
    </>
  );
}

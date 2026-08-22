import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getConversations } from "@/features/messaging/queries";
import { ConversationList } from "@/features/messaging/conversation-list";
import { Navbar } from "@/components/navbar";

export default async function MessagesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const conversations = await getConversations();

  return (
    <>
      <Navbar />
      <div className="k-page">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.75rem" }}>
          <h1 className="k-page-title">Messages</h1>
          <Link href="/dashboard" className="k-back">
            Find people →
          </Link>
        </div>

        <div className="k-card" style={{ padding: 0, overflow: "hidden" }}>
          <ConversationList conversations={conversations} />
        </div>
      </div>
    </>
  );
}

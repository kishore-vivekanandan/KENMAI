import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getConversation, getMessages } from "@/features/messaging/queries";
import { MessageThread } from "@/features/messaging/message-thread";
import { MessageComposer } from "@/features/messaging/message-composer";
import { Navbar } from "@/components/navbar";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [conv, messages] = await Promise.all([
    getConversation(id),
    getMessages(id),
  ]);

  if (!conv) notFound();

  const other = conv.other;
  const name = other.display_name ?? "Someone";

  return (
    <>
      <Navbar />
      <div className="k-page" style={{ maxWidth: 720, display: "flex", flexDirection: "column", height: "calc(100vh - 60px)" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem", marginBottom: "1.25rem", paddingBottom: "1.25rem", borderBottom: "1px solid var(--card-border)", flexShrink: 0 }}>
          <Link href="/messages" className="k-back" style={{ marginRight: "0.25rem" }}>←</Link>
          {other.avatar_url ? (
            <Image src={other.avatar_url} alt="" width={42} height={42} style={{ borderRadius: "999px" }} />
          ) : (
            <div className="k-avatar-fallback" style={{ width: 42, height: 42, fontSize: "1rem" }}>
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <Link href={`/people/${other.id}`} style={{ fontWeight: 700, color: "var(--text-primary)", textDecoration: "none", fontSize: "1rem" }}>
              {name}
            </Link>
            {other.headline && (
              <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: "0.1rem 0 0" }}>{other.headline}</p>
            )}
          </div>
        </div>

        {/* Thread + composer */}
        <MessageThread
          conversationId={id}
          initialMessages={messages}
          currentUserId={user.id}
        />
        <MessageComposer conversationId={id} />
      </div>
    </>
  );
}

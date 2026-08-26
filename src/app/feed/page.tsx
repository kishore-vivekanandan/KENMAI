import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { guardDeletionPending } from "@/lib/guard-deletion";
import { guardAgeVerification } from "@/lib/guard-age";
import { getFeed } from "@/features/posts/queries";
import { PostComposer } from "@/features/posts/post-composer";
import { PostCard } from "@/features/posts/post-card";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";
import { Greeting } from "@/components/greeting";
import { getAllVattams, getUserVattams } from "@/features/vattam/queries";
import { createClient } from "@/lib/supabase/server";

export default async function FeedPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  await guardDeletionPending(session.user.id);
  await guardAgeVerification(session.user.id);

  const supabase = createClient();
  const [posts, { data: profile }, vattams, { count: affiliationCount }, myVattamMemberships] = await Promise.all([
    getFeed(session.user.id),
    supabase.from("profiles").select("display_name, headline").eq("id", session.user.id).single(),
    getAllVattams(),
    supabase.from("affiliations").select("id", { count: "exact", head: true }).eq("profile_id", session.user.id),
    getUserVattams(session.user.id),
  ]);

  const name = profile?.display_name ?? session.user.name ?? session.user.email ?? "there";

  const isIncomplete = !profile?.display_name || !profile?.headline || !affiliationCount;

  return (
    <>
      <Navbar active="feed" />
      <div className="k-page">
        <Greeting name={name} />

        {isIncomplete && (
          <div style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "0.75rem",
            background: "rgba(13,148,136,0.06)",
            border: "1px solid rgba(13,148,136,0.2)",
            borderRadius: "12px",
            padding: "0.85rem 1rem",
            marginBottom: "1rem",
          }}>
            <span style={{ fontSize: "1rem", flexShrink: 0, marginTop: "0.05rem" }}>👋</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
                Complete your profile to get discovered
              </p>
              <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", margin: "0.2rem 0 0.6rem", lineHeight: 1.5 }}>
                {!affiliationCount
                  ? "Add the companies, universities, and communities you've been part of — that's how Kaenmai connects you with people."
                  : "Add a name and headline so people know who you are."}
              </p>
              <Link href="/profile" className="k-btn-primary" style={{ fontSize: "0.8rem", height: "32px", padding: "0 1rem", display: "inline-flex", alignItems: "center" }}>
                Complete profile →
              </Link>
            </div>
            <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", flexShrink: 0, alignSelf: "flex-start", marginTop: "0.1rem" }}>
              {!profile?.display_name ? "No name" : !profile?.headline ? "No headline" : "No affiliations"}
            </span>
          </div>
        )}

        <PostComposer vattams={vattams} myVattamIds={myVattamMemberships.map(m => m.vattam_id)} />

        {posts.length === 0 ? (
          <div className="k-empty" style={{ marginTop: "1.5rem" }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>
            </svg>
            <p>
              Your feed is quiet. Follow or connect with people you share an affiliation
              with, and their posts will show up here.
            </p>
            <Link href="/discovery" className="k-btn-primary">Find people →</Link>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginTop: "1.25rem" }}>
            {posts.map((post) => (
              <PostCard key={post.id} post={post} currentUserId={session.user.id} allVattams={vattams} myVattamIds={myVattamMemberships.map(m => m.vattam_id)} />
            ))}
          </div>
        )}
      </div>
      <BottomNav active="feed" />
    </>
  );
}

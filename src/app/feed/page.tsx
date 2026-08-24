import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getFeed } from "@/features/posts/queries";
import { PostComposer } from "@/features/posts/post-composer";
import { PostCard } from "@/features/posts/post-card";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";
import { Greeting } from "@/components/greeting";
import { getAllVattams } from "@/features/vattam/queries";
import { createClient } from "@/lib/supabase/server";

export default async function FeedPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  console.log("[feed] session.user.id:", session.user.id, "email:", session.user.email);

  const supabase = createClient();
  const [posts, { data: profile }, vattams] = await Promise.all([
    getFeed(session.user.id),
    supabase.from("profiles").select("display_name").eq("id", session.user.id).single(),
    getAllVattams(),
  ]);

  const name = profile?.display_name ?? session.user.name ?? session.user.email ?? "there";

  return (
    <>
      <Navbar active="feed" />
      <div className="k-page">
        <Greeting name={name} />

        <PostComposer vattams={vattams} />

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
              <PostCard key={post.id} post={post} currentUserId={session.user.id} />
            ))}
          </div>
        )}
      </div>
      <BottomNav active="feed" />
    </>
  );
}

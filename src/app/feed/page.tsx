import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { guardDeletionPending } from "@/lib/guard-deletion";
import { guardAgeVerification } from "@/lib/guard-age";
import { guardOnboarding } from "@/lib/guard-onboarding";
import { getFeedPosts } from "@/features/posts/queries";
import { PostComposer } from "@/features/posts/post-composer";
import { PostCard } from "@/features/posts/post-card";
import { FeedPostsArea } from "@/features/posts/components/feed-posts-area";
import type { FeedView } from "@/features/posts/components/feed-switcher";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";
import { Greeting } from "@/components/greeting";
import { GettingStarted } from "@/features/onboarding/getting-started";
import { getAllVattams, getUserVattams } from "@/features/vattam/queries";
import { createClient } from "@/lib/supabase/server";

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const currentView: FeedView = (view as FeedView) ?? "everyone";

  const session = await auth();
  if (!session?.user) redirect("/login");
  await guardDeletionPending(session.user.id);
  await guardAgeVerification(session.user.id);
  await guardOnboarding(session.user.id);

  const supabase = createClient();
  const [posts, { data: profile }, vattams, { count: affiliationCount }, myVattamMemberships] = await Promise.all([
    getFeedPosts(session.user.id, currentView),
    supabase.from("profiles").select("display_name, headline").eq("id", session.user.id).single(),
    getAllVattams(),
    supabase.from("affiliations").select("id", { count: "exact", head: true }).eq("profile_id", session.user.id),
    getUserVattams(session.user.id),
  ]);

  const name = profile?.display_name ?? session.user.name ?? session.user.email ?? "there";

  const hasAffiliation = !!affiliationCount;
  const inAVattam = myVattamMemberships.length > 0;
  const profileComplete = !!profile?.display_name && !!profile?.headline;

  return (
    <>
      <Navbar active="feed" />
      <div className="k-page">
        <Greeting name={name} />

        <GettingStarted
          hasAffiliation={hasAffiliation}
          inAVattam={inAVattam}
          profileComplete={profileComplete}
        />

        <PostComposer vattams={vattams} myVattamIds={myVattamMemberships.map(m => m.vattam_id)} />

        <FeedPostsArea view={currentView}>
        {posts.length === 0 ? (
          <div className="k-empty" style={{ marginTop: "1.5rem" }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>
            </svg>
            <p>
              {currentView === "me"
                ? "You haven't posted anything yet."
                : "Your feed is quiet. Follow or connect with people you share an affiliation with, and their posts will show up here."}
            </p>
            {currentView === "everyone" && (
              <Link href="/discovery" className="k-btn-primary">Find people →</Link>
            )}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginTop: "1.25rem" }}>
            {posts.map((post) => (
              <PostCard key={post.id} post={post} currentUserId={session.user.id} allVattams={vattams} myVattamIds={myVattamMemberships.map(m => m.vattam_id)} />
            ))}
          </div>
        )}
        </FeedPostsArea>
      </div>
      <BottomNav active="feed" />
    </>
  );
}

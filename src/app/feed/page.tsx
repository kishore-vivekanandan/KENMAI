import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { getFeed } from "@/features/posts/queries";
import { PostComposer } from "@/features/posts/post-composer";
import { PostCard } from "@/features/posts/post-card";

export default async function FeedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const posts = await getFeed();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-12 font-sans">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/dashboard"
            className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            People
          </Link>
          <Link
            href="/connections"
            className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Connections
          </Link>
          <Link
            href="/profile"
            className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Profile
          </Link>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            Sign out
          </button>
        </form>
      </header>

      <h1 className="text-2xl font-semibold tracking-tight">Your feed</h1>

      <PostComposer />

      {posts.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-black/[.12] px-6 py-12 text-center dark:border-white/[.16]">
          <p className="max-w-sm text-zinc-600 dark:text-zinc-400">
            Your feed is quiet. Follow or connect with people you share an affiliation
            with, and their posts will show up here.
          </p>
          <Link
            href="/dashboard"
            className="flex h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90"
          >
            Find people →
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} currentUserId={user.id} />
          ))}
        </div>
      )}
    </main>
  );
}

import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getComments,
  getPost,
  getReactionSummary,
} from "@/features/posts/queries";
import { linkify } from "@/features/posts/linkify";
import { ReactionBar } from "@/features/posts/reaction-bar";
import { CommentComposer } from "@/features/posts/comment-composer";
import { DeleteCommentButton } from "@/features/posts/delete-comment-button";
import { timeAgo } from "@/lib/time";
import { REACTION_KINDS } from "@/lib/types/posts";

export default async function PostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [post, comments, reactions] = await Promise.all([
    getPost(id),
    getComments(id),
    getReactionSummary(id),
  ]);

  if (!post) notFound();

  const authorName = post.author_name ?? "Someone";
  const reactionChips = REACTION_KINDS.filter((r) => reactions[r.kind]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-12 font-sans">
      <Link
        href="/feed"
        className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
      >
        ← Your feed
      </Link>

      <article className="flex flex-col gap-3 rounded-xl border border-black/[.08] p-4 dark:border-white/[.12]">
        <div className="flex items-center gap-3">
          <Link href={`/people/${post.author_id}`} className="shrink-0">
            {post.author_avatar ? (
              <Image
                src={post.author_avatar}
                alt=""
                width={40}
                height={40}
                className="rounded-full"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/[.06] font-medium dark:bg-white/[.10]">
                {authorName.charAt(0).toUpperCase()}
              </div>
            )}
          </Link>
          <div className="flex flex-col">
            <Link
              href={`/people/${post.author_id}`}
              className="font-semibold hover:underline"
            >
              {authorName}
            </Link>
            <span className="text-xs text-zinc-500">
              {timeAgo(post.created_at)}
            </span>
          </div>
        </div>

        <p className="whitespace-pre-wrap text-[15px] leading-6 text-zinc-800 dark:text-zinc-200">
          {linkify(post.body)}
        </p>

        {reactionChips.length > 0 && (
          <div className="flex flex-wrap gap-2 text-sm text-zinc-500">
            {reactionChips.map((r) => (
              <span key={r.kind}>
                {r.emoji} {reactions[r.kind]}
              </span>
            ))}
          </div>
        )}

        <ReactionBar
          postId={post.id}
          reactionCount={post.reaction_count}
          myReaction={post.my_reaction}
        />
      </article>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">
          {comments.length === 0
            ? "Comments"
            : `${comments.length} comment${comments.length === 1 ? "" : "s"}`}
        </h2>

        <CommentComposer postId={post.id} />

        <ul className="flex flex-col gap-4">
          {comments.map((c) => {
            const cName = c.author?.display_name ?? "Someone";
            const mine = c.author_id === user.id;
            return (
              <li key={c.id} className="flex gap-3">
                <Link href={`/people/${c.author_id}`} className="shrink-0">
                  {c.author?.avatar_url ? (
                    <Image
                      src={c.author.avatar_url}
                      alt=""
                      width={32}
                      height={32}
                      className="rounded-full"
                    />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[.06] text-sm font-medium dark:bg-white/[.10]">
                      {cName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </Link>
                <div className="flex flex-1 flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/people/${c.author_id}`}
                      className="text-sm font-medium hover:underline"
                    >
                      {cName}
                    </Link>
                    <span className="text-xs text-zinc-500">
                      {timeAgo(c.created_at)}
                    </span>
                    {mine && (
                      <DeleteCommentButton commentId={c.id} postId={post.id} />
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-zinc-800 dark:text-zinc-200">
                    {linkify(c.body)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}

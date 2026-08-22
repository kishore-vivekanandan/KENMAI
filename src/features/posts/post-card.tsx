import Image from "next/image";
import Link from "next/link";
import { linkify } from "./linkify";
import { ReactionBar } from "./reaction-bar";
import { DeletePostButton } from "./delete-post-button";
import { timeAgo } from "@/lib/time";
import type { FeedItem } from "@/lib/types/posts";

export function PostCard({
  post,
  currentUserId,
}: {
  post: FeedItem;
  currentUserId: string;
}) {
  const name = post.author_name ?? "Someone";
  const isMine = post.author_id === currentUserId;

  return (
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
              {name.charAt(0).toUpperCase()}
            </div>
          )}
        </Link>
        <div className="flex flex-1 flex-col">
          <Link
            href={`/people/${post.author_id}`}
            className="font-semibold hover:underline"
          >
            {name}
          </Link>
          <span className="text-xs text-zinc-500">
            {timeAgo(post.created_at)}
          </span>
        </div>
        {isMine && <DeletePostButton postId={post.id} />}
      </div>

      <p className="whitespace-pre-wrap text-[15px] leading-6 text-zinc-800 dark:text-zinc-200">
        {linkify(post.body)}
      </p>

      <ReactionBar
        postId={post.id}
        reactionCount={post.reaction_count}
        myReaction={post.my_reaction}
      />

      <Link
        href={`/feed/${post.id}`}
        className="text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300"
      >
        {post.comment_count === 0
          ? "Comment"
          : `${post.comment_count} comment${post.comment_count === 1 ? "" : "s"}`}
      </Link>
    </article>
  );
}

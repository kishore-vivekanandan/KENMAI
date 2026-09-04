import { PostCard } from "@/features/posts/post-card";
import type { SearchPostResult } from "@/lib/types/search";
import type { FeedItem } from "@/lib/types/posts";

export function PostResults({
  posts,
  currentUserId,
}: {
  posts: SearchPostResult[];
  currentUserId: string;
}) {
  if (posts.length === 0) {
    return <p className="k-search-empty-section">No posts found matching your search.</p>;
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      {posts.map((p) => (
        <PostCard
          key={p.id}
          post={{
            id: p.id,
            author_id: p.author_id,
            author_name: p.author_name,
            author_avatar: p.author_avatar,
            body: p.body,
            intent: null,
            created_at: p.created_at,
            comment_count: p.comment_count,
            reaction_count: p.reaction_count,
            my_reaction: p.my_reaction,
            vattam_tags: [],
            author_is_verified: p.author_is_verified,
          } as FeedItem}
          currentUserId={currentUserId}
        />
      ))}
    </div>
  );
}

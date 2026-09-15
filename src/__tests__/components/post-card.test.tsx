/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PostCard } from "@/features/posts/post-card";
import type { FeedItem } from "@/lib/types/posts";

// next/image and next/link need stubs in jsdom
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

// Mock server actions that post-card sub-components use
vi.mock("@/features/posts/actions", () => ({
  react: vi.fn().mockResolvedValue({ error: null }),
  deletePost: vi.fn().mockResolvedValue({ error: null }),
  createPost: vi.fn(),
  updatePost: vi.fn(),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
}));

// PostMenu shows different items for authors vs non-authors
vi.mock("@/features/posts/post-menu", () => ({
  PostMenu: ({ isMine }: { isMine?: boolean }) => (
    <div>
      {isMine ? (
        <>
          <button type="button">Edit</button>
          <button type="button">Delete</button>
          <button type="button" data-testid="share-btn">Share</button>
        </>
      ) : (
        <button type="button">Report post</button>
      )}
    </div>
  ),
}));

function makePost(overrides: Partial<FeedItem> = {}): FeedItem {
  return {
    id: "post-1",
    author_id: "author-1",
    author_name: "Alice",
    author_avatar: null,
    body: "Hello world",
    created_at: new Date().toISOString(),
    comment_count: 0,
    reaction_count: 0,
    my_reaction: null,
    vattam_tags: [],
    author_is_verified: false,
    ...overrides,
  };
}

describe("PostCard", () => {
  it("renders the author name", () => {
    render(<PostCard post={makePost()} currentUserId="viewer-1" />);
    expect(screen.getAllByText("Alice").length).toBeGreaterThan(0);
  });

  it("renders the post body", () => {
    render(<PostCard post={makePost({ body: "Test post content" })} currentUserId="viewer-1" />);
    expect(screen.getByText("Test post content")).toBeInTheDocument();
  });

  it("renders HTML body safely via dangerouslySetInnerHTML", () => {
    render(
      <PostCard
        post={makePost({ body: "<p>Rich <strong>text</strong></p>" })}
        currentUserId="viewer-1"
      />
    );
    expect(screen.getByText(/rich/i)).toBeInTheDocument();
  });

  it("shows Edit and Delete buttons for the post author", () => {
    render(<PostCard post={makePost({ author_id: "me" })} currentUserId="me" />);
    expect(screen.getByRole("button", { name: /edit/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument();
  });

  it("hides Edit and Delete buttons for other users", () => {
    render(<PostCard post={makePost({ author_id: "author-1" })} currentUserId="viewer-99" />);
    expect(screen.queryByRole("button", { name: /edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /report post/i })).toBeInTheDocument();
  });

  it("renders vattam tags as links", () => {
    const post = makePost({
      vattam_tags: [{ id: "v-1", name: "Running", emoji: "🏃", slug: "running" }],
    });
    render(<PostCard post={post} currentUserId="viewer-1" />);
    const tagLink = screen.getByRole("link", { name: /running/i });
    expect(tagLink).toHaveAttribute("href", "/discovery/running");
  });

  it("renders multiple vattam tags", () => {
    const post = makePost({
      vattam_tags: [
        { id: "v-1", name: "Running", emoji: "🏃", slug: "running" },
        { id: "v-2", name: "AI", emoji: "🤖", slug: "ai" },
      ],
    });
    render(<PostCard post={post} currentUserId="viewer-1" />);
    expect(screen.getByRole("link", { name: /running/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ai/i })).toBeInTheDocument();
  });

  it("renders share button for the post author", () => {
    render(<PostCard post={makePost({ author_id: "me" })} currentUserId="me" />);
    expect(screen.getByTestId("share-btn")).toBeInTheDocument();
  });

  it("renders Comment link pointing to post detail", () => {
    render(<PostCard post={makePost({ id: "post-99" })} currentUserId="viewer-1" />);
    const commentLink = screen.getByRole("link", { name: /comment/i });
    expect(commentLink).toHaveAttribute("href", "/feed/post-99");
  });

  it("shows comment count when > 0", () => {
    render(<PostCard post={makePost({ comment_count: 3 })} currentUserId="viewer-1" />);
    expect(screen.getByRole("link", { name: /3 comments/i })).toBeInTheDocument();
  });

  it("uses fallback avatar initial when no avatar_url", () => {
    render(<PostCard post={makePost({ author_avatar: null, author_name: "Bob" })} currentUserId="v-1" />);
    expect(screen.getByText("B")).toBeInTheDocument();
  });

  it("renders author avatar image when avatar_url provided", () => {
    render(
      <PostCard
        post={makePost({ author_avatar: "https://cdn.example.com/bob.jpg" })}
        currentUserId="v-1"
      />
    );
    // alt="" makes the img role="presentation"; query by alt attribute directly
    const img = document.querySelector('img[src="https://cdn.example.com/bob.jpg"]');
    expect(img).toBeInTheDocument();
  });

  it("shows the removed banner with reason and appeal link on a removed post", () => {
    const post = makePost({ id: "post-7", removed_at: "2026-09-15", removed_reason: "spam" });
    render(<PostCard post={post} currentUserId="author-1" />);
    expect(screen.getByText(/removed by moderators/i)).toBeInTheDocument();
    expect(screen.getByText(/reason: spam/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /appeal this decision/i })).toHaveAttribute(
      "href",
      "/auth/appeal-request?type=post&id=post-7",
    );
  });

  it("does not show the removed banner on a live post", () => {
    render(<PostCard post={makePost()} currentUserId="viewer-1" />);
    expect(screen.queryByText(/removed by moderators/i)).not.toBeInTheDocument();
  });
});
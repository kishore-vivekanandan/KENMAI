import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import FeedPage from "@/app/feed/page";
import { auth } from "@/auth";
import { getFeedPosts } from "@/features/posts/queries";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/features/posts/queries", () => ({
  getFeedPosts: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

// Mocking other imports used in FeedPage
vi.mock("@/features/affiliations/verified", () => ({
  getVerifiedProfileIds: vi.fn(),
}));
vi.mock("@/features/vattam/queries", () => ({
  getAllVattams: vi.fn(),
  getUserVattams: vi.fn(),
}));
vi.mock("@/features/onboarding/getting-started", () => ({
  GettingStarted: () => <div data-testid="getting-started" />,
}));
vi.mock("@/components/navbar", () => ({
  Navbar: () => <div data-testid="navbar" />,
}));
vi.mock("@/components/bottom-nav", () => ({
  BottomNav: () => <div data-testid="bottom-nav" />,
}));
vi.mock("@/components/greeting", () => ({
  Greeting: () => <div data-testid="greeting" />,
}));
vi.mock("@/features/posts/post-composer", () => ({
  PostComposer: () => <div data-testid="post-composer" />,
}));
vi.mock("@/features/posts/post-card", () => ({
  PostCard: () => <div data-testid="post-card" />,
}));
vi.mock("@/lib/guard-deletion", () => ({
  guardDeletionPending: vi.fn(),
}));
vi.mock("@/lib/guard-age", () => ({
  guardAgeVerification: vi.fn(),
}));
vi.mock("@/lib/guard-onboarding", () => ({
  guardOnboarding: vi.fn(),
}));

describe("FeedPage", () => {
  const mockUser = { id: "user123", name: "Test User" };

  beforeEach(() => {
    vi.clearAllMocks();
    (auth as any).mockResolvedValue({ user: mockUser });
    (createClient as any).mockReturnValue({
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: { display_name: "Test User", headline: "Dev" }, error: null }),
          }),
        }),
      }),
    });
  });

  it("renders the 'everyone' view by default", async () => {
    (getFeedPosts as any).mockResolvedValue([{ id: "p1", author_id: "a1" }]);

    // Next.js 15/React 19 requires searchParams to be a promise in some contexts, 
    // but for testing we just pass the object if the component expects it.
    // FeedPage expects: { searchParams: Promise<{ view?: string }> }
    const component = await render(
      <FeedPage searchParams={Promise.resolve({})} />
    );

    expect(getFeedPosts).toHaveBeenCalledWith("user123", "everyone");
  });

  it("renders the 'me' view when view=me is passed", async () => {
    (getFeedPosts as any).mockResolvedValue([{ id: "p1", author_id: "user123" }]);

    await render(
      <FeedPage searchParams={Promise.resolve({ view: "me" })} />
    );

    expect(getFeedPosts).toHaveBeenCalledWith("user123", "me");
  });

  it("renders empty state when no posts are returned", async () => {
    (getFeedPosts as any).mockResolvedValue([]);

    await render(
      <FeedPage searchParams={Promise.resolve({ view: "me" })} />
    );

    expect(screen.getByText(/You haven't posted anything yet/i)).toBeInTheDocument();
  });
});

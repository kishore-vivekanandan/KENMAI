import { describe, it, expect, vi, beforeEach } from "vitest";
import { getFeedPosts } from "@/features/posts/queries";
import { createClient } from "@/lib/supabase/server";

// Mock Supabase server client
const mockSupabase = {
  rpc: vi.fn(),
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => mockSupabase,
}));

describe("getFeedPosts", () => {
  const userId = "user123";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls feed RPC when view is 'everyone'", async () => {
    mockSupabase.rpc.mockResolvedValue({ data: [{ id: "p1", author_id: "a1" }], error: null });

    const result = await getFeedPosts(userId, "everyone");

    expect(mockSupabase.rpc).toHaveBeenCalledWith("feed", { p_user_id: userId });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("p1");
  });

  it("calls getPostsByUser (via direct select) when view is 'me'", async () => {
    // getPostsByUser uses .from("posts").select(...).eq("author_id", userId).is("removed_at", null).order(...)
    mockSupabase.from = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
    });
    
    // We need to simulate the chain ending in a promise that returns the data
    // In getPostsByUser, it chain-calls .order() and then it looks like it expects some structure
    // Actually, the return from getPostsByUser is await supabase.from("posts").select(...)...
    // It's a bit tricky to mock this complex chain without a "thenable"
    
    // Let's use a simpler approach: mock the return of the whole chain
    const mockPosts = [{ id: "p_me", author_id: userId }];
    (mockSupabase.from as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: mockPosts, error: null }),
    });

    const result = await getFeedPosts(userId, "me");

    expect(mockSupabase.from).toHaveBeenCalledWith("posts");
    expect(result).toEqual(mockPosts);
  });
});

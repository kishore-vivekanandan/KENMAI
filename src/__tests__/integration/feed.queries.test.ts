/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as queries from "@/features/posts/queries";
import { createClient } from "@/lib/supabase/server";
import { getVerifiedProfileIds } from "@/features/affiliations/verified";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/features/affiliations/verified", () => ({
  getVerifiedProfileIds: vi.fn(),
}));

describe("getFeedPosts", () => {
  const userId = "user123";
  let mockSupabase: any;

  beforeEach(() => {
    vi.clearAllMocks();
    (getVerifiedProfileIds as any).mockResolvedValue(new Set([]));

    mockSupabase = {
      rpc: vi.fn(),
      from: vi.fn().mockImplementation((table: string) => {
        const base = {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockReturnThis(),
        };

        if (table === "comments") {
          base.select.mockReturnValue({
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockReturnThis(), 
          });
          base.select.mockReturnValue({
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: [], error: null }),
          });
        }
        
        if (table === "reactions") {
          base.select.mockReturnValue({
            eq: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
          });
          base.select.mockReturnValue({
            eq: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          });
        }

        return base;
      }),
    };

    (createClient as any).mockReturnValue(mockSupabase);
  });

  it("calls feed RPC when view is 'everyone'", async () => {
    mockSupabase.rpc.mockResolvedValue({ data: [{ id: "p1", author_id: "a1" }], error: null });

    const result = await queries.getFeedPosts(userId, "everyone");

    expect(mockSupabase.rpc).toHaveBeenCalledWith("feed", { p_user_id: userId });
    expect(result).toHaveLength(1);
  });

  it("calls getPostsByUser when view is 'me'", async () => {
    const mockPosts = [{ id: "p_me", author_id: userId }];
    
    mockSupabase.from.mockImplementation((table: string) => {
      if (table === "posts") {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: mockPosts, error: null }),
        };
      }
      if (table === "comments") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
        };
      }
      if (table === "reactions") {
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        };
      }
      return { select: vi.fn().mockReturnThis() };
    });

    const result = await queries.getFeedPosts(userId, "me");

    expect(mockSupabase.from).toHaveBeenCalledWith("posts");
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("p_me");
  });
});
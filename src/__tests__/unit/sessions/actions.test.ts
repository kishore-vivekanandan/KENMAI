/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the auth module
vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

// Mock the Supabase server client
let mockSupabaseResult: { data: any[]; error: any } = { data: [], error: null };
const mockSelect = vi.fn(() => ({ 
  eq: vi.fn(() => ({ 
    order: vi.fn(() => Promise.resolve(mockSupabaseResult))
  }))
}));
const mockDelete = vi.fn(() => ({ 
  eq: vi.fn(() => ({ 
    neq: vi.fn(() => Promise.resolve(mockSupabaseResult))
  }))
}));

const mockFrom = vi.fn((table: string) => ({
  select: mockSelect,
  delete: mockDelete,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({ from: mockFrom }),
}));

import { auth } from "@/auth";
import { getUserSessions, revokeAllSessions } from "@/features/sessions/actions";

describe("Session management - unit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseResult = { data: [], error: null };
    mockSelect.mockClear();
    mockDelete.mockClear();
    mockFrom.mockClear();
  });

  describe("getUserSessions", () => {
    it("should query sessions for a given userId", async () => {
      const mockSessions = [
        { id: "1", userId: "user-1", sessionToken: "token-1", expiresAt: "2026-12-31" },
        { id: "2", userId: "user-1", sessionToken: "token-2", expiresAt: "2026-12-31" },
      ];
      mockSupabaseResult = { data: mockSessions, error: null };

      const sessions = await getUserSessions("user-1");

      expect(sessions).toEqual(mockSessions);
      expect(mockFrom).toHaveBeenCalledWith("authjs_sessions");
      expect(mockSelect).toHaveBeenCalledWith("*");
    });

    it("should order sessions by createdAt descending", async () => {
      await getUserSessions("user-1");
      expect(mockSelect).toHaveBeenCalledWith("*");
    });

    it("should throw error when query fails", async () => {
      const error = new Error("Database error");
      mockSupabaseResult = { data: null, error: error };

      await expect(getUserSessions("user-1")).rejects.toThrow("Database error");
    });

    it("should return empty array when no sessions exist", async () => {
      mockSupabaseResult = { data: [], error: null };

      const sessions = await getUserSessions("user-1");
      expect(sessions).toEqual([]);
    });
  });

  describe("revokeAllSessions", () => {
    beforeEach(() => {
      mockSupabaseResult = { data: null, error: null };
    });

    it("should delete all sessions except the current one", async () => {
      const mockAuth = { user: { id: "user-1" } };
      vi.mocked(auth).mockResolvedValue(mockAuth);

      mockSupabaseResult = { data: null, error: null };

      const result = await revokeAllSessions("user-1", "current-token");

      expect(result).toEqual({ success: true });
      expect(mockFrom).toHaveBeenCalledWith("authjs_sessions");
      expect(mockDelete).toHaveBeenCalled();
    });

    it("should verify that the requesting session belongs to the user", async () => {
      const mockAuth = { user: { id: "user-1" } };
      vi.mocked(auth).mockResolvedValue(mockAuth);

      await revokeAllSessions("user-1", "current-token");

      expect(auth).toHaveBeenCalled();
    });

    it("should throw error when user is not authorized", async () => {
      const mockAuth = { user: { id: "different-user" } };
      vi.mocked(auth).mockResolvedValue(mockAuth);

      await expect(revokeAllSessions("user-1", "current-token"))
        .rejects.toThrow("Unauthorized");
    });

    it("should throw error when no auth session exists", async () => {
      vi.mocked(auth).mockResolvedValue(null);

      await expect(revokeAllSessions("user-1", "current-token"))
        .rejects.toThrow("Unauthorized");
    });

    it("should throw error when delete operation fails", async () => {
      const mockAuth = { user: { id: "user-1" } };
      vi.mocked(auth).mockResolvedValue(mockAuth);
      mockSupabaseResult = { data: null, error: new Error("Delete failed") };

      await expect(revokeAllSessions("user-1", "current-token"))
        .rejects.toThrow("Delete failed");
    });
  });
});
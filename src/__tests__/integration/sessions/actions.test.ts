import { describe, it, expect, vi, beforeEach } from "vitest";
import { addInvite, removeInvite } from "@/features/invites/admin-actions";
import { getUserSessions, revokeAllSessions } from "@/features/sessions/actions";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

import { auth } from "@/auth";

// —— Thenable-self Supabase mock ─────────────────────────────────────────────
let resolveWith: unknown = { data: [], error: null };
const eqCalls: [string, unknown][] = [];
const neqCalls: [string, unknown][] = [];

const self: Record<string, unknown> = {};
const chainFn = () => self;
const makeThen = () =>
  (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(resolveWith).then(onFulfilled, onRejected);

for (const m of ["from", "select", "delete", "order"]) self[m] = chainFn;
self.eq = (col: string, val: unknown) => { eqCalls.push([col, val]); return self; };
self.neq = (col: string, val: unknown) => { neqCalls.push([col, val]); return self; };
self.then = makeThen();

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

function setSessionForUser(userId: string) {
  vi.mocked(auth).mockResolvedValue({ user: { id: userId } } as never);
}

function setDifferentUser() {
  vi.mocked(auth).mockResolvedValue({ user: { id: "different-user" } } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  resolveWith = { data: [], error: null };
  eqCalls.length = 0;
  neqCalls.length = 0;
  self.then = makeThen();
});

describe("Session management - integration", () => {
  describe("getUserSessions", () => {
    it("should return sessions for a user", async () => {
      resolveWith = {
        data: [
          { id: "1", userId: "user-1", sessionToken: "token-1", expiresAt: "2026-12-31" },
          { id: "2", userId: "user-1", sessionToken: "token-2", expiresAt: "2026-12-31" },
        ],
        error: null,
      };

      const sessions = await getUserSessions("user-1");

      expect(sessions).toHaveLength(2);
      expect(sessions[0].userId).toBe("user-1");
      expect(sessions[1].userId).toBe("user-1");
      expect(eqCalls).toContainEqual(["userId", "user-1"]);
    });

    it("should return empty array when no sessions exist", async () => {
      resolveWith = { data: [], error: null };

      const sessions = await getUserSessions("non-existent-user");
      expect(sessions).toEqual([]);
    });

    it("should pass through database errors", async () => {
      resolveWith = { data: null, error: { message: "Connection failed" } };

      await expect(getUserSessions("user-1")).rejects.toThrow("Connection failed");
    });
  });

  describe("revokeAllSessions", () => {
    it("should allow user to revoke all their sessions except current", async () => {
      setSessionForUser("user-1");

      resolveWith = { data: null, error: null }; // Delete succeeds

      const result = await revokeAllSessions("user-1", "current-session-token");

      expect(result).toEqual({ success: true });
      expect(eqCalls).toContainEqual(["userId", "user-1"]);
      expect(neqCalls).toContainEqual(["sessionToken", "current-session-token"]);
    });

    it("should preserve the current session", async () => {
      setSessionForUser("user-1");

      // Verify that current session token is excluded from deletion
      resolveWith = { data: null, error: null };

      await revokeAllSessions("user-1", "current-session-token");

      expect(neqCalls).toContainEqual(["sessionToken", "current-session-token"]);
    });

    it("should reject when caller is not the session owner", async () => {
      setSessionForUser("user-1");

      await expect(revokeAllSessions("different-user", "token"))
        .rejects.toThrow("Unauthorized");
    });

    it("should reject when session does not belong to any user", async () => {
      resolveWith = { data: null, error: null };

      // Auth returns null (no session)
      vi.mocked(auth).mockResolvedValue(null);

      await expect(revokeAllSessions("user-1", "token"))
        .rejects.toThrow();
    });

    it("should pass through database errors during deletion", async () => {
      setSessionForUser("user-1");
      resolveWith = { data: null, error: { message: "Foreign key constraint violated" } };

      await expect(revokeAllSessions("user-1", "token"))
        .rejects.toThrow("Foreign key constraint violated");
    });
  });
});
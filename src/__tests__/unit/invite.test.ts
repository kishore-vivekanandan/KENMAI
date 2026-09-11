/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";

// isInvited builds its own service-role client via @/lib/supabase/server.
// Mock it so from("invites").select("email") resolves to a controllable result.
let selectResult: { data: { email: string }[] | null; error: unknown } = {
  data: [],
  error: null,
};
const mockSelect = vi.fn(() => Promise.resolve(selectResult));
const mockFrom = vi.fn(() => ({ select: mockSelect }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ from: mockFrom }) }));

import { isInvited } from "@/lib/invite";

beforeEach(() => {
  vi.clearAllMocks();
  selectResult = { data: [], error: null };
});

describe("isInvited (DB-backed)", () => {
  describe("open access (empty table)", () => {
    it("allows any email when the table is empty", async () => {
      selectResult = { data: [], error: null };
      expect(await isInvited("anyone@example.com")).toBe(true);
    });
    it("allows null/undefined email when the table is empty", async () => {
      expect(await isInvited(null)).toBe(true);
      expect(await isInvited(undefined)).toBe(true);
    });
    it("queries the invites table", async () => {
      await isInvited("x@y.com");
      expect(mockFrom).toHaveBeenCalledWith("invites");
      expect(mockSelect).toHaveBeenCalledWith("email");
    });
  });

  describe("gate active (non-empty table)", () => {
    beforeEach(() => {
      selectResult = { data: [{ email: "alice@example.com" }, { email: "bob@example.com" }], error: null };
    });

    it("allows a listed email", async () => {
      expect(await isInvited("alice@example.com")).toBe(true);
      expect(await isInvited("bob@example.com")).toBe(true);
    });
    it("rejects an unlisted email", async () => {
      expect(await isInvited("eve@example.com")).toBe(false);
    });
    it("rejects null / undefined / empty email", async () => {
      expect(await isInvited(null)).toBe(false);
      expect(await isInvited(undefined)).toBe(false);
      expect(await isInvited("")).toBe(false);
    });
    it("matches case-insensitively and trims the argument", async () => {
      expect(await isInvited("ALICE@EXAMPLE.COM")).toBe(true);
      expect(await isInvited("  bob@example.com  ")).toBe(true);
    });
  });

  it("matches stored mixed-case entries case-insensitively", async () => {
    selectResult = { data: [{ email: "Alice@Example.COM" }], error: null };
    expect(await isInvited("alice@example.com")).toBe(true);
  });

  it("fails OPEN on a DB error (preserves prior env-absent behaviour)", async () => {
    selectResult = { data: null, error: { message: "boom" } };
    expect(await isInvited("anyone@example.com")).toBe(true);
  });
});
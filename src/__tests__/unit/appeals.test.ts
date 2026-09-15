/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { submitAppealRequest } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

// ── Thenable-self Supabase mock ───────────────────────────────────────────────
// The rate-limit check ends its chain on `.gte()` and reads `{ count }`; the
// appeal insert ends on `.select()` and reads `{ data, error }`. Route those two
// terminal calls to controllable spies; every other chain step returns self.

let insertResult: { data?: unknown; error?: unknown } = { data: [{ id: "a-1" }], error: null };
const mockGte = vi.fn();
const insertSelect = vi.fn();

const self: any = {};

function wire() {
  for (const m of ["from", "eq", "insert"]) self[m] = vi.fn().mockReturnValue(self);
  // .select() serves both the rate-limit count chain and the insert chain. The
  // rate-limit call passes ("id", { count: "exact", head: true }) and continues
  // to .eq().gte(); the insert call passes no count option and is the terminal.
  self.select = (_col?: unknown, options?: { count?: string }) => {
    if (options?.count === "exact") return self;
    return insertSelect();
  };
  self.gte = () => mockGte();
}
wire();

beforeEach(() => {
  vi.clearAllMocks();
  wire();
  insertResult = { data: [{ id: "a-1" }], error: null };
  mockGte.mockResolvedValue({ count: 0, error: null });
  insertSelect.mockImplementation(() => Promise.resolve(insertResult));
  vi.mocked(createClient).mockReturnValue(self);
});

function appealForm(overrides: Record<string, string> = {}) {
  const fields: Record<string, string> = {
    requesterEmail: "user@example.com",
    targetType: "post",
    targetId: "post-123",
    reason: "This was a mistake",
    ...overrides,
  };
  const formData = new FormData();
  for (const [k, v] of Object.entries(fields)) formData.append(k, v);
  return formData;
}

describe("submitAppealRequest", () => {
  it("submits a valid appeal and returns a success message", async () => {
    const result = await submitAppealRequest(undefined, appealForm());
    expect(result).toEqual({ success: expect.stringContaining("submitted") });
    expect(self.from).toHaveBeenCalledWith("appeals");
  });

  it("returns a validation error when required fields are missing", async () => {
    const formData = new FormData();
    formData.append("requesterEmail", "user@example.com");
    // targetType, targetId, reason missing

    const result = await submitAppealRequest(undefined, formData);
    expect(result).toEqual({ error: "All fields are required." });
  });

  it("surfaces a database error from the insert", async () => {
    insertResult = { data: null, error: { message: "DB error" } };
    const result = await submitAppealRequest(undefined, appealForm());
    expect(result).toEqual({ error: "DB error" });
  });

  it("blocks a request that exceeds the rate limit", async () => {
    mockGte.mockResolvedValueOnce({ count: 999, error: null });
    const result = await submitAppealRequest(undefined, appealForm());
    expect((result as { error: string }).error).toMatch(/too fast/i);
  });

  it("normalizes the requester email to lowercase before persisting", async () => {
    const insertSpy = vi.fn(() => self);
    self.insert = insertSpy;

    await submitAppealRequest(undefined, appealForm({ requesterEmail: "User@Example.COM" }));
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({ requester_email: "user@example.com" }),
    );
  });

  it("stores a null profile_id when the client sends an empty value", async () => {
    const insertSpy = vi.fn(() => self);
    self.insert = insertSpy;

    // An unauthenticated suspended user submits with the blank hidden profileId
    // field. The row must persist profile_id as null, not the empty string.
    await submitAppealRequest(undefined, appealForm({ profileId: "" }));
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({ profile_id: null, status: "pending" }),
    );
  });
});

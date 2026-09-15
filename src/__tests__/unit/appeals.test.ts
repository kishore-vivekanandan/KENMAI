/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { submitAppealRequest } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));

// ── Thenable-self Supabase mock ───────────────────────────────────────────────
// The rate-limit check ends its chain on `.gte()` and reads `{ count }`; the
// appeal insert is the terminal await and reads `{ error }`. Route those two
// terminal calls to controllable spies; every other chain step returns self.

let insertResult: { error?: unknown } = { error: null };
const mockGte = vi.fn();

const self: any = {};

function wire() {
  for (const m of ["from", "eq"]) self[m] = vi.fn().mockReturnValue(self);
  // .insert() is the terminal await for the appeal write — thenable, resolves to
  // insertResult. (A spy in a specific test can override it to assert the row.)
  self.insert = vi.fn(() => Promise.resolve(insertResult));
  // .select() serves the rate-limit count chain: ("id", { count: "exact", head })
  // then .eq().gte().
  self.select = () => self;
  self.gte = () => mockGte();
}
wire();

beforeEach(() => {
  vi.clearAllMocks();
  wire();
  insertResult = { error: null };
  mockGte.mockResolvedValue({ count: 0, error: null });
  vi.mocked(createClient).mockReturnValue(self);
  vi.mocked(auth).mockResolvedValue(null as any); // logged-out appellant by default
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
    insertResult = { error: { message: "DB error" } };
    const result = await submitAppealRequest(undefined, appealForm());
    expect(result).toEqual({ error: "DB error" });
  });

  it("blocks a request that exceeds the rate limit", async () => {
    mockGte.mockResolvedValueOnce({ count: 999, error: null });
    const result = await submitAppealRequest(undefined, appealForm());
    expect((result as { error: string }).error).toMatch(/too fast/i);
  });

  it("normalizes the requester email to lowercase before persisting", async () => {
    await submitAppealRequest(undefined, appealForm({ requesterEmail: "User@Example.COM" }));
    expect(self.insert).toHaveBeenCalledWith(
      expect.objectContaining({ requester_email: "user@example.com" }),
    );
  });

  it("attributes the appeal to the session user, not any form-supplied id", async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: "session-user-1" } } as any);
    // A malicious form tries to attribute the appeal to someone else — ignored.
    await submitAppealRequest(undefined, appealForm({ profileId: "victim-9" }));
    expect(self.insert).toHaveBeenCalledWith(
      expect.objectContaining({ profile_id: "session-user-1", status: "pending" }),
    );
  });

  it("stores a null profile_id when the appellant has no session", async () => {
    // A suspended user who can't log in has no session — attributed by email only.
    await submitAppealRequest(undefined, appealForm());
    expect(self.insert).toHaveBeenCalledWith(
      expect.objectContaining({ profile_id: null, status: "pending" }),
    );
  });
});

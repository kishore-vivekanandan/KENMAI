/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { submitReport } from "@/features/reports/actions";

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

// ── Thenable-self Supabase mock (see ARCHITECTURE "Supabase mock pattern") ─────

let insertResult: unknown = { error: null };
const mockInsert = vi.fn();
// checkRateLimit ends its chain with .gte(); resolve it independently.
const mockGteResolution = vi.fn();

const self: Record<string, unknown> = {};
const chainFn = () => self;

function wireChain() {
  for (const m of ["from", "select", "eq"]) self[m] = chainFn;
  self.gte = (..._args: unknown[]) => mockGteResolution();
  self.insert = mockInsert;
}

wireChain();

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

/** Set the rate-limit window count returned by checkRateLimit's .gte query. */
function setRateCount(n: number) {
  mockGteResolution.mockResolvedValueOnce({ count: n, error: null });
}

const TARGET = { type: "post" as const, id: "post-1" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as any);
  wireChain();
  insertResult = { error: null };
  mockInsert.mockImplementation(() => Promise.resolve(insertResult));
  mockGteResolution.mockResolvedValue({ count: 0, error: null });
});

describe("submitReport", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await submitReport(TARGET, "spam")).toEqual({ error: "You must be signed in." });
  });

  it("returns { error: null } on success", async () => {
    expect(await submitReport(TARGET, "spam", "looks spammy")).toEqual({ error: null });
  });

  it("maps a unique-violation to already_reported", async () => {
    insertResult = { error: { code: "23505", message: "duplicate" } };
    expect(await submitReport(TARGET, "spam")).toEqual({ error: "already_reported" });
  });

  it("returns a rate-limit error and does not insert when flooding", async () => {
    setRateCount(30);
    const result = await submitReport(TARGET, "spam");
    expect(result.error).toMatch(/too fast/i);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("proceeds when the rate-limit count query errors (fail-open)", async () => {
    mockGteResolution.mockResolvedValueOnce({ count: null, error: { message: "db down" } });
    expect(await submitReport(TARGET, "spam")).toEqual({ error: null });
    expect(mockInsert).toHaveBeenCalled();
  });
});
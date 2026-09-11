/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1", email: "u@example.com" } }),
}));

import { auth } from "@/auth";
import { exportMyData } from "@/features/privacy/actions";

// Thenable-self mock. exportMyData fires many parallel queries; only the first
// (profiles) ends on .single() — everything else ends on .order()/.maybeSingle().
// Resolve .single() with the profile row and the rest benignly (empty).
const mockSingle = vi.fn();
const mockMaybeSingle = vi.fn();
const self: Record<string, unknown> = {};
const chainFn = () => self;

function wire() {
  for (const m of ["from", "select", "eq", "or", "order"]) self[m] = chainFn;
  self.single = mockSingle;
  self.maybeSingle = mockMaybeSingle;
  // Chains that end on .order() (posts/comments/affiliations/…) await `self`.
  self.then = (r: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(r);
}
wire();

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

beforeEach(() => {
  vi.clearAllMocks();
  wire();
  vi.mocked(auth).mockResolvedValue({ user: { id: "user-1", email: "u@example.com" } } as never);
  mockMaybeSingle.mockResolvedValue({ data: null, error: null });
});

describe("exportMyData — member_since", () => {
  it("sources member_since from the profile's created_at (not authjs_users)", async () => {
    // profiles is the only .single() call in the export.
    mockSingle.mockResolvedValue({
      data: { display_name: "Alice", headline: null, location: null, bio: null, avatar_url: null, created_at: "2026-01-15T00:00:00Z" },
      error: null,
    });

    const result = await exportMyData();
    expect("data" in result).toBe(true);
    if (!("data" in result)) return;

    const parsed = JSON.parse(result.data);
    expect(parsed.account.member_since).toBe("2026-01-15T00:00:00Z");
    expect(parsed.account.email).toBe("u@example.com");
  });

  it("falls back to null member_since when the profile has no created_at", async () => {
    mockSingle.mockResolvedValue({ data: { display_name: "Alice" }, error: null });

    const result = await exportMyData();
    if (!("data" in result)) throw new Error("expected data");
    const parsed = JSON.parse(result.data);
    expect(parsed.account.member_since).toBeNull();
  });

  it("returns an error when unauthenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null as never);
    expect(await exportMyData()).toEqual({ error: "You must be signed in." });
  });
});
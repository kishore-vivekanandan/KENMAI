/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { sendMessage } from "@/features/messaging/actions";

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

// ── Thenable-self Supabase mock (see ARCHITECTURE "Supabase mock pattern") ─────

let resolveWith: unknown = { error: null };
const mockSingle = vi.fn();
const mockMaybeSingle = vi.fn();
// checkRateLimit ends its chain with .gte(); resolve it independently.
const mockGteResolution = vi.fn();

const self: Record<string, unknown> = {};
const chainFn = () => self;

function wireChain() {
  for (const m of ["from", "select", "insert", "eq", "or"]) self[m] = chainFn;
  self.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(resolveWith).then(onFulfilled, onRejected);
  self.gte = (..._args: unknown[]) => mockGteResolution();
  self.single = mockSingle;
  self.maybeSingle = mockMaybeSingle;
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

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as any);
  resolveWith = { error: null };
  wireChain();
  // Conversation lookup returns a pair including the sender; block lookup finds none.
  mockSingle.mockResolvedValue({
    data: { participant_a: "user-1", participant_b: "user-2" },
    error: null,
  });
  mockMaybeSingle.mockResolvedValue({ data: null, error: null });
  mockGteResolution.mockResolvedValue({ count: 0, error: null });
  revalidatePath.mockReset();
});

describe("sendMessage", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await sendMessage("conv-1", "hi")).toEqual({ error: "You must be signed in." });
  });

  it("returns error when the message is empty", async () => {
    expect(await sendMessage("conv-1", "   ")).toEqual({ error: "Message cannot be empty." });
  });

  it("returns { error: null } on success", async () => {
    expect(await sendMessage("conv-1", "hello")).toEqual({ error: null });
  });

  it("returns a rate-limit error and skips the conversation lookup when flooding", async () => {
    setRateCount(30);
    const result = await sendMessage("conv-1", "hello");
    expect(result.error).toMatch(/too fast/i);
    // Rate check sits before the conversation .single() lookup.
    expect(mockSingle).not.toHaveBeenCalled();
  });

  it("proceeds when the rate-limit count query errors (fail-open)", async () => {
    mockGteResolution.mockResolvedValueOnce({ count: null, error: { message: "db down" } });
    expect(await sendMessage("conv-1", "hello")).toEqual({ error: null });
  });

  it("blocks a message between blocked users", async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: { id: "block-1" }, error: null });
    expect(await sendMessage("conv-1", "hello")).toEqual({
      error: "You cannot message this user.",
    });
  });

  it("blocks a message to a suspended user", async () => {
    // 1st maybeSingle = block check (none); 2nd = other participant's status.
    mockMaybeSingle
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { account_status: "suspended" }, error: null });
    expect(await sendMessage("conv-1", "hello")).toEqual({
      error: "You cannot message this user.",
    });
  });
});
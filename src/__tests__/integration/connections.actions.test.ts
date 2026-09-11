/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  followUser,
  unfollowUser,
  sendConnectionRequest,
  respondToRequest,
  disconnect,
  cancelConnectionRequest,
} from "@/features/connections/actions";

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

// ── Thenable self mock ────────────────────────────────────────────────────────
// Every chain method returns `self`. `self` is thenable so `await chain.eq(...)` works.
// Terminal resolution is controlled via `resolveWith`.

let resolveWith: unknown = { error: null };

const self: Record<string, unknown> = {};
const chainFn = () => self;
const makeThen = () =>
  (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(resolveWith).then(onFulfilled, onRejected);

// Named terminal mocks for cases we need to inspect
const mockInsert = vi.fn();
const mockRpc = vi.fn();
// connectionCount ends its chain with .or() which must be thenable
const mockOrResolution = vi.fn();
// checkRateLimit ends its chain with .gte() which must be thenable
const mockGteResolution = vi.fn();

for (const m of ["from", "select", "update", "delete", "eq", "neq", "is", "gt", "order", "limit"]) {
  self[m] = chainFn;
}
// .or() returns self but is also thenable (connectionCount awaits it directly)
self.or = (..._args: unknown[]) => {
  const orObj = { ...self };
  orObj.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    mockOrResolution().then(onFulfilled, onRejected);
  return orObj;
};
// .gte() resolves the rate-limit count query directly (checkRateLimit awaits it)
self.gte = (..._args: unknown[]) => mockGteResolution();
self.then = makeThen();
self.insert = mockInsert;
self.rpc = mockRpc;

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

function setConnectionCount(n: number) {
  mockOrResolution.mockResolvedValueOnce({ count: n });
}

/** Set the rate-limit window count returned by checkRateLimit's .gte query. */
function setRateCount(n: number) {
  mockGteResolution.mockResolvedValueOnce({ count: n, error: null });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as any);
  resolveWith = { error: null };
  self.then = makeThen();
  self.or = (..._args: unknown[]) => {
    const orObj = { ...self };
    orObj.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
      mockOrResolution().then(onFulfilled, onRejected);
    return orObj;
  };
  self.gte = (..._args: unknown[]) => mockGteResolution();
  mockInsert.mockResolvedValue({ error: null });
  mockRpc.mockResolvedValue({ error: null });
  mockOrResolution.mockResolvedValue({ count: 0 });
  mockGteResolution.mockResolvedValue({ count: 0, error: null });
  revalidatePath.mockReset();
});

// ── followUser ────────────────────────────────────────────────────────────────

describe("followUser", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await followUser("user-2")).toEqual({ error: "You must be signed in." });
  });

  it("returns error when following self", async () => {
    expect(await followUser("user-1")).toEqual({ error: "You can't follow yourself." });
  });

  it("returns error when DB reports following_limit_reached", async () => {
    mockInsert.mockResolvedValueOnce({ error: { message: "following_limit_reached" } });
    const result = await followUser("user-2");
    expect(result.error).toContain("1,000");
  });

  it("surfaces generic DB error", async () => {
    mockInsert.mockResolvedValueOnce({ error: { message: "unique violation" } });
    expect(await followUser("user-2")).toEqual({ error: "unique violation" });
  });

  it("returns { error: null } and revalidates on success", async () => {
    expect(await followUser("user-2")).toEqual({ error: null });
    expect(revalidatePath).toHaveBeenCalledWith("/people/user-2");
  });
});

// ── unfollowUser ──────────────────────────────────────────────────────────────

describe("unfollowUser", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await unfollowUser("user-2")).toEqual({ error: "You must be signed in." });
  });

  it("returns { error: null } on success", async () => {
    expect(await unfollowUser("user-2")).toEqual({ error: null });
  });

  it("revalidates profile on success", async () => {
    await unfollowUser("user-2");
    expect(revalidatePath).toHaveBeenCalledWith("/people/user-2");
  });
});

// ── sendConnectionRequest ─────────────────────────────────────────────────────

describe("sendConnectionRequest", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await sendConnectionRequest("user-2", "hi")).toEqual({
      error: "You must be signed in.",
    });
  });

  it("returns error when connecting to self", async () => {
    expect(await sendConnectionRequest("user-1", "hi")).toEqual({
      error: "You can't connect with yourself.",
    });
  });

  it("returns error when at connection limit", async () => {
    setConnectionCount(150);
    const result = await sendConnectionRequest("user-2", "hi");
    expect(result.error).toContain("150 connections");
  });

  it("returns a rate-limit error when too many recent requests", async () => {
    setRateCount(40);
    const result = await sendConnectionRequest("user-2", "hi");
    expect(result.error).toMatch(/too fast/i);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("proceeds when the rate-limit count query errors (fail-open)", async () => {
    mockGteResolution.mockResolvedValueOnce({ count: null, error: { message: "db down" } });
    setConnectionCount(0);
    expect(await sendConnectionRequest("user-2", "hi")).toEqual({ error: null });
    expect(mockInsert).toHaveBeenCalled();
  });

  it("returns { error: null } when under limit", async () => {
    setConnectionCount(10);
    expect(await sendConnectionRequest("user-2", "hello")).toEqual({ error: null });
  });

  it("sets note to null when empty", async () => {
    setConnectionCount(0);
    let capturedPayload: Record<string, unknown> | null = null;
    mockInsert.mockImplementationOnce((payload: Record<string, unknown>) => {
      capturedPayload = payload;
      return Promise.resolve({ error: null });
    });
    await sendConnectionRequest("user-2", "");
    expect(capturedPayload?.note).toBeNull();
  });

  it("truncates note to 280 chars", async () => {
    setConnectionCount(0);
    let capturedPayload: Record<string, unknown> | null = null;
    mockInsert.mockImplementationOnce((payload: Record<string, unknown>) => {
      capturedPayload = payload;
      return Promise.resolve({ error: null });
    });
    await sendConnectionRequest("user-2", "x".repeat(400));
    expect((capturedPayload?.note as string).length).toBeLessThanOrEqual(280);
  });
});

// ── respondToRequest ──────────────────────────────────────────────────────────

describe("respondToRequest", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await respondToRequest("req-1", "accepted")).toEqual({
      error: "You must be signed in.",
    });
  });

  it("calls RPC with correct status for accepted", async () => {
    await respondToRequest("req-1", "accepted");
    expect(mockRpc).toHaveBeenCalledWith(
      "respond_to_connection_request",
      expect.objectContaining({ p_status: "accepted" })
    );
  });

  it("returns { error: null } for declined", async () => {
    expect(await respondToRequest("req-1", "declined")).toEqual({ error: null });
  });

  it("returns friendly error when own limit reached", async () => {
    mockRpc.mockResolvedValueOnce({ error: { message: "your_connection_limit_reached" } });
    const result = await respondToRequest("req-1", "accepted");
    expect(result.error).toContain("150 connections");
  });

  it("returns friendly error when their limit reached", async () => {
    mockRpc.mockResolvedValueOnce({ error: { message: "their_connection_limit_reached" } });
    const result = await respondToRequest("req-1", "accepted");
    expect(result.error).toContain("connection limit");
  });

  it("revalidates /connections on success", async () => {
    await respondToRequest("req-1", "accepted");
    expect(revalidatePath).toHaveBeenCalledWith("/connections");
  });
});

// ── disconnect ────────────────────────────────────────────────────────────────

describe("disconnect", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await disconnect("user-2")).toEqual({ error: "You must be signed in." });
  });

  it("returns { error: null } on success", async () => {
    expect(await disconnect("user-2")).toEqual({ error: null });
  });

  it("revalidates /connections and profile", async () => {
    await disconnect("user-2");
    expect(revalidatePath).toHaveBeenCalledWith("/connections");
    expect(revalidatePath).toHaveBeenCalledWith("/people/user-2");
  });
});

// ── cancelConnectionRequest ───────────────────────────────────────────────────

describe("cancelConnectionRequest", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await cancelConnectionRequest("req-1", "user-2")).toEqual({
      error: "You must be signed in.",
    });
  });

  it("returns { error: null } on success", async () => {
    expect(await cancelConnectionRequest("req-1", "user-2")).toEqual({ error: null });
  });

  it("revalidates target profile on success", async () => {
    await cancelConnectionRequest("req-1", "user-2");
    expect(revalidatePath).toHaveBeenCalledWith("/people/user-2");
  });
});
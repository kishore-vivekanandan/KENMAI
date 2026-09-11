/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { updatePresenceEnabled } from "@/features/profiles/presence-actions";

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

let updateResult: unknown = { error: null };
let lastUpdatePayload: Record<string, unknown> | null = null;
let lastEqArgs: [string, unknown] | null = null;
const mockUpdate = vi.fn((payload: Record<string, unknown>) => {
  lastUpdatePayload = payload;
  return self;
});
const self: Record<string, unknown> = {};
self.from = () => self;
self.update = mockUpdate as unknown as () => typeof self;
self.eq = (col: string, val: unknown) => {
  lastEqArgs = [col, val];
  return Promise.resolve(updateResult);
};

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as never);
  updateResult = { error: null };
  lastUpdatePayload = null;
  lastEqArgs = null;
});

describe("updatePresenceEnabled", () => {
  it("rejects when unauthenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null);
    expect(await updatePresenceEnabled(false)).toEqual({ error: "You must be signed in." });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("updates presence_enabled for the current user", async () => {
    const result = await updatePresenceEnabled(false);
    expect(result).toEqual({ error: null });
    expect(lastUpdatePayload).toEqual({ presence_enabled: false });
    expect(lastEqArgs).toEqual(["id", "user-1"]);
  });

  it("supports re-enabling presence", async () => {
    await updatePresenceEnabled(true);
    expect(lastUpdatePayload).toEqual({ presence_enabled: true });
  });

  it("revalidates the profile and own person page on success", async () => {
    await updatePresenceEnabled(false);
    expect(revalidatePath).toHaveBeenCalledWith("/profile");
    expect(revalidatePath).toHaveBeenCalledWith("/people/user-1");
  });

  it("surfaces a DB error", async () => {
    updateResult = { error: { message: "db down" } };
    expect(await updatePresenceEnabled(true)).toEqual({ error: "db down" });
  });
});
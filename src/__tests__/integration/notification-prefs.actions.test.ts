/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { updateNotificationPref } from "@/features/notifications/notification-prefs-actions";

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

let updateResult: unknown = { error: null };
let lastUpdatePayload: Record<string, unknown> | null = null;
const mockUpdate = vi.fn((payload: Record<string, unknown>) => {
  lastUpdatePayload = payload;
  return self;
});
const self: Record<string, unknown> = {};
self.from = () => self;
self.update = mockUpdate as unknown as () => typeof self;
self.eq = () => Promise.resolve(updateResult);

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as never);
  updateResult = { error: null };
  lastUpdatePayload = null;
});

describe("updateNotificationPref", () => {
  it("rejects when unauthenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null);
    expect(await updateNotificationPref("interactions", false)).toEqual({ error: "You must be signed in." });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("updates the correct column for each category", async () => {
    await updateNotificationPref("interactions", false);
    expect(lastUpdatePayload).toEqual({ notify_interactions: false });

    await updateNotificationPref("kalam", true);
    expect(lastUpdatePayload).toEqual({ notify_kalam: true });

    await updateNotificationPref("network", false);
    expect(lastUpdatePayload).toEqual({ notify_network: false });
  });

  it("revalidates the profile page on success", async () => {
    await updateNotificationPref("kalam", false);
    expect(revalidatePath).toHaveBeenCalledWith("/profile");
  });

  it("surfaces a DB error", async () => {
    updateResult = { error: { message: "db down" } };
    expect(await updateNotificationPref("kalam", false)).toEqual({ error: "db down" });
  });
});
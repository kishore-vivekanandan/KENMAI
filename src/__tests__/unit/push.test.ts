/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";

const mockSetVapidDetails = vi.fn();
const mockSendNotification = vi.fn();
vi.mock("web-push", () => ({
  default: {
    setVapidDetails: (...a: unknown[]) => mockSetVapidDetails(...a),
    sendNotification: (...a: unknown[]) => mockSendNotification(...a),
  },
}));

// Supabase: select().eq() resolves to the subscription list; delete().in() records prunes.
let subsResult: { data: unknown } = { data: [] };
const mockDeleteIn = vi.fn().mockResolvedValue({ error: null });
const mockDelete = vi.fn().mockReturnValue({ in: mockDeleteIn });
const mockEq = vi.fn(() => ({ then: (r: (v: unknown) => unknown) => Promise.resolve(subsResult).then(r) }));
const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
const mockFrom = vi.fn().mockReturnValue({ select: mockSelect, delete: mockDelete });
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ from: mockFrom }) }));

import { sendPushToUser } from "@/lib/push";

function sub(id: string, endpoint = `https://push/${id}`) {
  return { id, endpoint, p256dh: "p", auth: "a" };
}

const payload = { title: "Kaenmai", body: "hi", url: "/feed" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.resetModules();
  process.env.VAPID_PUBLIC_KEY = "pub";
  process.env.VAPID_PRIVATE_KEY = "priv";
  process.env.VAPID_SUBJECT = "mailto:a@b.c";
  subsResult = { data: [] };
  mockSendNotification.mockResolvedValue({});
  mockDeleteIn.mockResolvedValue({ error: null });
});

describe("sendPushToUser", () => {
  it("does nothing when VAPID is unconfigured", async () => {
    delete process.env.VAPID_PRIVATE_KEY;
    // Fresh module instance so the cached vapidConfigured flag from other tests
    // in this file does not leak in — keeps this test order-independent.
    vi.resetModules();
    const { sendPushToUser: freshSend } = await import("@/lib/push");
    await freshSend("user-1", payload);
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockSendNotification).not.toHaveBeenCalled();
  });

  it("does nothing when the user has no subscriptions", async () => {
    subsResult = { data: [] };
    await sendPushToUser("user-1", payload);
    expect(mockSendNotification).not.toHaveBeenCalled();
  });

  it("sends to every subscribed device", async () => {
    subsResult = { data: [sub("s1"), sub("s2")] };
    await sendPushToUser("user-1", payload);
    expect(mockSendNotification).toHaveBeenCalledTimes(2);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("prunes subscriptions that return 410 Gone", async () => {
    subsResult = { data: [sub("s1"), sub("s2")] };
    mockSendNotification
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(Object.assign(new Error("gone"), { statusCode: 410 }));
    await sendPushToUser("user-1", payload);
    expect(mockDelete).toHaveBeenCalled();
    expect(mockDeleteIn).toHaveBeenCalledWith("id", ["s2"]);
  });

  it("prunes on 404 as well", async () => {
    subsResult = { data: [sub("s1")] };
    mockSendNotification.mockRejectedValueOnce(Object.assign(new Error("nf"), { statusCode: 404 }));
    await sendPushToUser("user-1", payload);
    expect(mockDeleteIn).toHaveBeenCalledWith("id", ["s1"]);
  });

  it("does NOT prune on transient errors (e.g. 500) and never throws", async () => {
    subsResult = { data: [sub("s1")] };
    mockSendNotification.mockRejectedValueOnce(Object.assign(new Error("boom"), { statusCode: 500 }));
    await expect(sendPushToUser("user-1", payload)).resolves.toBeUndefined();
    expect(mockDelete).not.toHaveBeenCalled();
  });
});
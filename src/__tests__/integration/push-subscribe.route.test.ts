/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST as subscribe } from "@/app/api/push/subscribe/route";
import { POST as unsubscribe } from "@/app/api/push/unsubscribe/route";

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

const mockUpsert = vi.fn().mockResolvedValue({ error: null });
const mockDeleteEq2 = vi.fn().mockResolvedValue({ error: null });
const mockDeleteEq1 = vi.fn().mockReturnValue({ eq: mockDeleteEq2 });
const mockDelete = vi.fn().mockReturnValue({ eq: mockDeleteEq1 });
const mockFrom = vi.fn().mockReturnValue({ upsert: mockUpsert, delete: mockDelete });

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({ from: mockFrom }),
}));

function makeRequest(path: string, body: unknown): NextRequest {
  const req = new NextRequest(`http://localhost${path}`, { method: "POST", body: "stub" });
  req.json = vi.fn().mockResolvedValue(body);
  return req;
}

const validSub = {
  endpoint: "https://push.example.com/abc",
  keys: { p256dh: "key-p", auth: "key-a" },
};

beforeEach(() => {
  vi.clearAllMocks();
  mockUpsert.mockResolvedValue({ error: null });
  mockDeleteEq2.mockResolvedValue({ error: null });
  mockDeleteEq1.mockReturnValue({ eq: mockDeleteEq2 });
  mockDelete.mockReturnValue({ eq: mockDeleteEq1 });
  mockFrom.mockReturnValue({ upsert: mockUpsert, delete: mockDelete });
});

describe("POST /api/push/subscribe", () => {
  it("returns 401 when unauthenticated", async () => {
    setUnauthenticated();
    const res = await subscribe(makeRequest("/api/push/subscribe", validSub));
    expect(res.status).toBe(401);
  });

  it("returns 400 when the subscription is missing keys", async () => {
    const res = await subscribe(
      makeRequest("/api/push/subscribe", { endpoint: "https://x", keys: {} }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when the body is not valid JSON", async () => {
    const req = new NextRequest("http://localhost/api/push/subscribe", { method: "POST", body: "stub" });
    req.json = vi.fn().mockRejectedValue(new Error("bad json"));
    const res = await subscribe(req);
    expect(res.status).toBe(400);
  });

  it("upserts the subscription for the current user and returns ok", async () => {
    const res = await subscribe(makeRequest("/api/push/subscribe", validSub));
    expect(res.status).toBe(200);
    expect(mockFrom).toHaveBeenCalledWith("push_subscriptions");
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        profile_id: "user-1",
        endpoint: validSub.endpoint,
        p256dh: "key-p",
        auth: "key-a",
      }),
      { onConflict: "endpoint" },
    );
  });

  it("returns 500 when the upsert fails", async () => {
    mockUpsert.mockResolvedValueOnce({ error: { message: "db down" } });
    const res = await subscribe(makeRequest("/api/push/subscribe", validSub));
    expect(res.status).toBe(500);
  });
});

describe("POST /api/push/unsubscribe", () => {
  it("returns 401 when unauthenticated", async () => {
    setUnauthenticated();
    const res = await unsubscribe(makeRequest("/api/push/unsubscribe", { endpoint: "https://x" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when endpoint is missing", async () => {
    const res = await unsubscribe(makeRequest("/api/push/unsubscribe", {}));
    expect(res.status).toBe(400);
  });

  it("deletes the subscription scoped to endpoint and current user", async () => {
    const res = await unsubscribe(
      makeRequest("/api/push/unsubscribe", { endpoint: "https://push.example.com/abc" }),
    );
    expect(res.status).toBe(200);
    expect(mockFrom).toHaveBeenCalledWith("push_subscriptions");
    expect(mockDeleteEq1).toHaveBeenCalledWith("endpoint", "https://push.example.com/abc");
    expect(mockDeleteEq2).toHaveBeenCalledWith("profile_id", "user-1");
  });
});
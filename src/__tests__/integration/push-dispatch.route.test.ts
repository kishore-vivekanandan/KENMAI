import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockSendPushToUser = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/push", () => ({
  sendPushToUser: (...args: unknown[]) => mockSendPushToUser(...args),
}));

// Notification lookup (.single) then unread count (head:true → resolves via then).
const mockSingle = vi.fn();
let countResult: { count: number } = { count: 3 };
const self: Record<string, unknown> = {};
const chain = () => self;
for (const m of ["from", "select", "eq", "is"]) self[m] = chain;
self.single = mockSingle;
self.then = (resolve: (v: unknown) => unknown) => Promise.resolve(countResult).then(resolve);

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

import { POST as dispatch } from "@/app/api/push/dispatch/route";

const SECRET = "test-secret";

function makeRequest(body: unknown, secret: string | null = SECRET): NextRequest {
  const req = new NextRequest("http://localhost/api/push/dispatch", { method: "POST", body: "stub" });
  req.json = vi.fn().mockResolvedValue(body);
  if (secret !== null) req.headers.set("x-push-dispatch-secret", secret);
  return req;
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.PUSH_DISPATCH_SECRET = SECRET;
  countResult = { count: 3 };
  mockSingle.mockResolvedValue({
    data: {
      id: "n-1",
      recipient_id: "user-2",
      type: "post_mention",
      entity_id: "post-9",
      actor: { display_name: "Ravi" },
    },
  });
});

describe("POST /api/push/dispatch", () => {
  it("returns 403 when the shared secret is missing", async () => {
    const res = await dispatch(makeRequest({ notification_id: "n-1" }, null));
    expect(res.status).toBe(403);
    expect(mockSendPushToUser).not.toHaveBeenCalled();
  });

  it("returns 403 when the shared secret is wrong", async () => {
    const res = await dispatch(makeRequest({ notification_id: "n-1" }, "nope"));
    expect(res.status).toBe(403);
  });

  it("returns 400 when notification_id is missing", async () => {
    const res = await dispatch(makeRequest({}));
    expect(res.status).toBe(400);
  });

  it("returns 404 when the notification does not exist", async () => {
    mockSingle.mockResolvedValueOnce({ data: null });
    const res = await dispatch(makeRequest({ notification_id: "missing" }));
    expect(res.status).toBe(404);
    expect(mockSendPushToUser).not.toHaveBeenCalled();
  });

  it("sends a push to the recipient with type-correct copy and url", async () => {
    const res = await dispatch(makeRequest({ notification_id: "n-1" }));
    expect(res.status).toBe(200);
    expect(mockSendPushToUser).toHaveBeenCalledWith(
      "user-2",
      expect.objectContaining({
        title: "Ravi mentioned you in a post",
        url: "/feed/post-9",
        badge: 3,
      }),
    );
  });

  it("routes direct_message notifications to /messages", async () => {
    mockSingle.mockResolvedValueOnce({
      data: { id: "n-2", recipient_id: "user-2", type: "direct_message", entity_id: "msg-1", actor: { display_name: "Priya" } },
    });
    await dispatch(makeRequest({ notification_id: "n-2" }));
    expect(mockSendPushToUser).toHaveBeenCalledWith(
      "user-2",
      expect.objectContaining({ url: "/messages", title: "Priya sent you a message" }),
    );
  });

  it("falls back to 'Someone' when the actor has no display name", async () => {
    mockSingle.mockResolvedValueOnce({
      data: { id: "n-3", recipient_id: "user-2", type: "follow", entity_id: null, actor: null },
    });
    await dispatch(makeRequest({ notification_id: "n-3" }));
    expect(mockSendPushToUser).toHaveBeenCalledWith(
      "user-2",
      expect.objectContaining({ url: "/connections", title: "Someone started following you" }),
    );
  });
});

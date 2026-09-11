/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockSendPushToUser = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/push", () => ({
  sendPushToUser: (...args: unknown[]) => mockSendPushToUser(...args),
}));

// resolvePostId turns a comment entity_id into its post id. Mocked so the
// dispatch route's URL building can be asserted without a comments lookup.
const mockResolvePostId = vi.fn();
vi.mock("@/lib/notification-target", () => ({
  resolvePostId: (...args: unknown[]) => mockResolvePostId(...args),
}));

// Notification lookup (.single), prefs lookup (.maybeSingle), unread count (then).
const mockSingle = vi.fn();
const mockMaybeSingle = vi.fn();
let countResult: { count: number } = { count: 3 };
const self: Record<string, unknown> = {};
const chain = () => self;
for (const m of ["from", "select", "eq", "is"]) self[m] = chain;
self.single = mockSingle;
self.maybeSingle = mockMaybeSingle;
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
  // Default: entity_id is already a post id (pass-through).
  mockResolvePostId.mockImplementation((entityId: string | null) => Promise.resolve(entityId));
  // Default prefs: all categories on.
  mockMaybeSingle.mockResolvedValue({
    data: { notify_interactions: true, notify_kalam: true, notify_network: true },
  });
  mockSingle.mockResolvedValue({
    data: {
      id: "n-1",
      recipient_id: "user-2",
      type: "post_mention",
      entity_id: "post-9",
      entity_type: "post",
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

  it("resolves a comment notification to its post URL (not the comment id)", async () => {
    mockSingle.mockResolvedValueOnce({
      data: {
        id: "n-c",
        recipient_id: "user-2",
        type: "post_comment",
        entity_id: "comment-123",
        entity_type: "comment",
        actor: { display_name: "Suma" },
      },
    });
    // resolvePostId maps the comment id to its post.
    mockResolvePostId.mockResolvedValueOnce("post-42");
    await dispatch(makeRequest({ notification_id: "n-c" }));
    expect(mockResolvePostId).toHaveBeenCalledWith("comment-123", "comment");
    expect(mockSendPushToUser).toHaveBeenCalledWith(
      "user-2",
      expect.objectContaining({ url: "/feed/post-42", title: "Suma commented on your post" }),
    );
  });

  it("routes direct_message notifications to /messages", async () => {
    mockSingle.mockResolvedValueOnce({
      data: { id: "n-2", recipient_id: "user-2", type: "direct_message", entity_id: "msg-1", entity_type: "message", actor: { display_name: "Priya" } },
    });
    await dispatch(makeRequest({ notification_id: "n-2" }));
    expect(mockSendPushToUser).toHaveBeenCalledWith(
      "user-2",
      expect.objectContaining({ url: "/messages", title: "Priya sent you a message" }),
    );
  });

  it("falls back to 'Someone' when the actor has no display name", async () => {
    mockSingle.mockResolvedValueOnce({
      data: { id: "n-3", recipient_id: "user-2", type: "follow", entity_id: null, entity_type: null, actor: null },
    });
    await dispatch(makeRequest({ notification_id: "n-3" }));
    expect(mockSendPushToUser).toHaveBeenCalledWith(
      "user-2",
      expect.objectContaining({ url: "/connections", title: "Someone started following you" }),
    );
  });

  it("routes a kalam_match to the post with help-focused copy", async () => {
    mockSingle.mockResolvedValueOnce({
      data: { id: "n-k", recipient_id: "user-2", type: "kalam_match", entity_id: "post-7", entity_type: "post", actor: { display_name: "Meera" } },
    });
    await dispatch(makeRequest({ notification_id: "n-k" }));
    expect(mockSendPushToUser).toHaveBeenCalledWith(
      "user-2",
      expect.objectContaining({ url: "/feed/post-7", title: "Meera posted something you can help with" }),
    );
  });

  it("skips the push when the recipient muted that category", async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: { notify_interactions: false, notify_kalam: true, notify_network: true },
    });
    // default notification is a post_mention → interactions category (muted)
    const res = await dispatch(makeRequest({ notification_id: "n-1" }));
    expect(res.status).toBe(200);
    expect(mockSendPushToUser).not.toHaveBeenCalled();
  });

  it("routes an affiliation_joined to the joiner's profile", async () => {
    mockSingle.mockResolvedValueOnce({
      data: { id: "n-a", recipient_id: "user-2", actor_id: "joiner-9", type: "affiliation_joined", entity_id: null, entity_type: null, actor: { display_name: "Arun" } },
    });
    await dispatch(makeRequest({ notification_id: "n-a" }));
    expect(mockSendPushToUser).toHaveBeenCalledWith(
      "user-2",
      expect.objectContaining({ url: "/people/joiner-9" }),
    );
  });
});
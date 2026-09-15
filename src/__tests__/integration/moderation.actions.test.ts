/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  removePostAsAdmin,
  removeCommentAsAdmin,
  restorePost,
  restoreComment,
  suspendUser,
  unsuspendUser,
} from "@/features/admin/moderation-actions";

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({ auth: vi.fn() }));
import { auth } from "@/auth";

const ADMIN_ID = "admin-1";

// ── Thenable-self mock, with side-table writes tracked separately ──
// `update().eq()...` chains resolve to `mutationResult`. Two writes are routed
// to dedicated spies: the audit-log (`from("moderation_actions").insert`) and
// the author notification (`from("notifications").insert`). The author lookup
// (`from("posts"/"comments").select("author_id").eq().single()`) resolves to
// `authorResult` so removePostAsAdmin/removeCommentAsAdmin can find their target.

let mutationResult: unknown = { error: null };
let authorResult: { data: unknown } = { data: { author_id: "author-1" } };
const logInsert = vi.fn();
const notifyInsert = vi.fn();

const self: Record<string, unknown> = {};
const chainFn = () => self;

function wireChain() {
  for (const m of ["select", "update", "eq"]) self[m] = chainFn;
  self.single = () => Promise.resolve(authorResult);
  self.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(mutationResult).then(onFulfilled, onRejected);
  // from() routes the audit-log and notification tables to dedicated insert
  // spies; everything else stays on the thenable self.
  self.from = (table: string) => {
    if (table === "moderation_actions") return { insert: logInsert };
    if (table === "notifications") return { insert: notifyInsert };
    return self;
  };
}

wireChain();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

beforeEach(() => {
  vi.clearAllMocks();
  process.env.KAENMAI_ADMIN_PROFILE_ID = ADMIN_ID;
  vi.mocked(auth).mockResolvedValue({ user: { id: ADMIN_ID } } as any);
  mutationResult = { error: null };
  authorResult = { data: { author_id: "author-1" } };
  wireChain();
  logInsert.mockResolvedValue({ error: null });
  notifyInsert.mockResolvedValue({ error: null });
  revalidatePath.mockReset();
});

describe("removePostAsAdmin", () => {
  it("rejects a non-admin without mutating or logging", async () => {
    vi.mocked(auth).mockResolvedValueOnce({ user: { id: "someone-else" } } as any);
    expect(await removePostAsAdmin("post-1")).toEqual({ error: "Unauthorized" });
    expect(logInsert).not.toHaveBeenCalled();
  });

  it("rejects when unauthenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null);
    expect(await removePostAsAdmin("post-1")).toEqual({ error: "Unauthorized" });
  });

  it("soft-removes and writes an audit-log row on success", async () => {
    expect(await removePostAsAdmin("post-1", "rep-1", "spam")).toEqual({ error: null });
    expect(logInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "post_removed", target_type: "post", target_id: "post-1", report_id: "rep-1" }),
    );
  });

  it("notifies the post author that their content was removed", async () => {
    authorResult = { data: { author_id: "author-9" } };
    await removePostAsAdmin("post-1");
    expect(notifyInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient_id: "author-9",
        actor_id: ADMIN_ID,
        type: "content_removed",
        entity_id: "post-1",
        entity_type: "post",
      }),
    );
  });

  it("returns an error and does not mutate when the post no longer exists", async () => {
    authorResult = { data: null };
    expect(await removePostAsAdmin("gone")).toEqual({ error: "Post not found" });
    expect(logInsert).not.toHaveBeenCalled();
    expect(notifyInsert).not.toHaveBeenCalled();
  });

  it("still removes the post, and logs, when the author notification fails (fail-soft, not swallowed)", async () => {
    // Regression: content_removed was missing from notifications_type_check, so
    // this insert threw in production and the removal appeared to work while the
    // author was never told. The removal must still succeed, but the failure
    // must surface in logs rather than vanish.
    notifyInsert.mockResolvedValueOnce({ error: { message: "violates check constraint" } });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await removePostAsAdmin("post-1")).toEqual({ error: null });
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("failed to notify"));

    errorSpy.mockRestore();
  });

  it("still succeeds when the audit-log write errors (fail-open)", async () => {
    logInsert.mockRejectedValueOnce(new Error("log down"));
    expect(await removePostAsAdmin("post-1")).toEqual({ error: null });
  });

  it("surfaces a mutation error", async () => {
    mutationResult = { error: { message: "update failed" } };
    expect(await removePostAsAdmin("post-1")).toEqual({ error: "update failed" });
  });
});

describe("removeCommentAsAdmin", () => {
  it("logs comment_removed on success", async () => {
    expect(await removeCommentAsAdmin("c-1", "rep-2")).toEqual({ error: null });
    expect(logInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "comment_removed", target_type: "comment", target_id: "c-1" }),
    );
  });

  it("notifies the comment author that their content was removed", async () => {
    authorResult = { data: { author_id: "author-3" } };
    await removeCommentAsAdmin("c-1");
    expect(notifyInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient_id: "author-3",
        type: "content_removed",
        entity_id: "c-1",
        entity_type: "comment",
      }),
    );
  });

  it("returns an error when the comment no longer exists", async () => {
    authorResult = { data: null };
    expect(await removeCommentAsAdmin("gone")).toEqual({ error: "Comment not found" });
    expect(logInsert).not.toHaveBeenCalled();
    expect(notifyInsert).not.toHaveBeenCalled();
  });
});

describe("restorePost", () => {
  it("rejects a non-admin", async () => {
    vi.mocked(auth).mockResolvedValueOnce({ user: { id: "nope" } } as any);
    expect(await restorePost("post-1")).toEqual({ error: "Unauthorized" });
    expect(logInsert).not.toHaveBeenCalled();
  });

  it("restores and logs post_restored on success", async () => {
    expect(await restorePost("post-1", "rep-1")).toEqual({ error: null });
    expect(logInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "post_restored", target_type: "post", target_id: "post-1" }),
    );
  });
});

describe("restoreComment", () => {
  it("restores and logs comment_restored on success", async () => {
    expect(await restoreComment("c-1")).toEqual({ error: null });
    expect(logInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "comment_restored", target_type: "comment", target_id: "c-1" }),
    );
  });
});

describe("suspendUser", () => {
  it("rejects a non-admin", async () => {
    vi.mocked(auth).mockResolvedValueOnce({ user: { id: "nope" } } as any);
    expect(await suspendUser("u-2")).toEqual({ error: "Unauthorized" });
  });

  it("refuses to suspend the admin's own account", async () => {
    expect(await suspendUser(ADMIN_ID)).toEqual({ error: "You can't suspend your own account." });
    expect(logInsert).not.toHaveBeenCalled();
  });

  it("suspends and logs on success", async () => {
    expect(await suspendUser("u-2", "rep-9", "abuse")).toEqual({ error: null });
    expect(logInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "user_suspended", target_type: "user", target_id: "u-2" }),
    );
  });

  it("notifies the suspended user", async () => {
    await suspendUser("u-2");
    expect(notifyInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient_id: "u-2",
        type: "account_suspended",
        entity_id: "u-2",
        entity_type: "user",
      }),
    );
  });
});

describe("unsuspendUser", () => {
  it("unsuspends and logs on success", async () => {
    expect(await unsuspendUser("u-2")).toEqual({ error: null });
    expect(logInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "user_unsuspended", target_type: "user", target_id: "u-2" }),
    );
  });
});
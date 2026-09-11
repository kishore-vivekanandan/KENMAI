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

// ── Thenable-self mock, with the moderation_actions insert tracked separately ──
// `update().eq()...` chains resolve to `mutationResult`. The audit-log write is
// `from("moderation_actions").insert(...)` — captured by `logInsert`.

let mutationResult: unknown = { error: null };
const logInsert = vi.fn();

const self: Record<string, unknown> = {};
const chainFn = () => self;

function wireChain() {
  for (const m of ["select", "update", "eq"]) self[m] = chainFn;
  self.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(mutationResult).then(onFulfilled, onRejected);
  // from() routes the audit-log table to a dedicated insert spy; everything else
  // stays on the thenable self.
  self.from = (table: string) => {
    if (table === "moderation_actions") return { insert: logInsert };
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
  wireChain();
  logInsert.mockResolvedValue({ error: null });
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
});

describe("unsuspendUser", () => {
  it("unsuspends and logs on success", async () => {
    expect(await unsuspendUser("u-2")).toEqual({ error: null });
    expect(logInsert).toHaveBeenCalledWith(
      expect.objectContaining({ action: "user_unsuspended", target_type: "user", target_id: "u-2" }),
    );
  });
});
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { resolveAppeal } from "@/app/admin/appeals/actions";
import {
  restorePost,
  restoreComment,
  unsuspendUser,
} from "@/features/admin/moderation-actions";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
import { auth } from "@/auth";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

// The restore/unsuspend moderation actions are unit-tested elsewhere; here we
// only assert that resolveAppeal dispatches to the right one per target type,
// propagates their failures, and records the resolution. Mock them out.
vi.mock("@/features/admin/moderation-actions", () => ({
  restorePost: vi.fn(),
  restoreComment: vi.fn(),
  unsuspendUser: vi.fn(),
}));

// ── Thenable-self Supabase mock ───────────────────────────────────────────────
// The appeal fetch ends on .single() → `appealResult`; the status update ends on
// .eq() and resolves to `updateResult`.

const ADMIN_ID = "admin-1";
let appealResult: { data: unknown; error: unknown } = {
  data: { id: "ap-1", target_type: "post", target_id: "post-1" },
  error: null,
};
let updateResult: unknown = { error: null };
const mockSingle = vi.fn();
const updateSpy = vi.fn();

const self: any = {};
const chainFn = () => self;

function wire() {
  for (const m of ["from", "select", "eq"]) self[m] = chainFn;
  self.update = (...args: unknown[]) => {
    updateSpy(...args);
    return self;
  };
  self.single = mockSingle;
  self.then = (r: (v: unknown) => unknown, j?: (e: unknown) => unknown) =>
    Promise.resolve(updateResult).then(r, j);
}
wire();

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

beforeEach(() => {
  vi.clearAllMocks();
  wire();
  process.env.KAENMAI_ADMIN_PROFILE_ID = ADMIN_ID;
  vi.mocked(auth).mockResolvedValue({ user: { id: ADMIN_ID } } as any);
  appealResult = { data: { id: "ap-1", target_type: "post", target_id: "post-1" }, error: null };
  updateResult = { error: null };
  mockSingle.mockImplementation(() => Promise.resolve(appealResult));
  vi.mocked(restorePost).mockResolvedValue({ error: null });
  vi.mocked(restoreComment).mockResolvedValue({ error: null });
  vi.mocked(unsuspendUser).mockResolvedValue({ error: null });
});

describe("resolveAppeal", () => {
  it("rejects a non-admin without touching the appeal", async () => {
    vi.mocked(auth).mockResolvedValueOnce({ user: { id: "someone-else" } } as any);
    expect(await resolveAppeal("ap-1", "approved")).toEqual({ error: "Unauthorized" });
    expect(restorePost).not.toHaveBeenCalled();
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("rejects when unauthenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null);
    expect(await resolveAppeal("ap-1", "approved")).toEqual({ error: "Unauthorized" });
  });

  it("returns an error when the appeal does not exist", async () => {
    appealResult = { data: null, error: null };
    expect(await resolveAppeal("missing", "approved")).toEqual({ error: "Appeal not found." });
  });

  it("restores the post when an approved appeal targets a post", async () => {
    appealResult = { data: { id: "ap-1", target_type: "post", target_id: "post-7" }, error: null };
    expect(await resolveAppeal("ap-1", "approved")).toEqual({ success: true });
    // The appeal id is recorded as `detail`, NOT as reportId — report_id is a FK
    // to reports, and an appeal id is not a report (regression: it violated the FK).
    expect(restorePost).toHaveBeenCalledWith("post-7", undefined, "appeal ap-1");
  });

  it("restores the comment when an approved appeal targets a comment", async () => {
    appealResult = { data: { id: "ap-2", target_type: "comment", target_id: "c-9" }, error: null };
    await resolveAppeal("ap-2", "approved");
    expect(restoreComment).toHaveBeenCalledWith("c-9", undefined, "appeal ap-2");
  });

  it("unsuspends the user when an approved appeal targets an account", async () => {
    appealResult = { data: { id: "ap-3", target_type: "account", target_id: "user-4" }, error: null };
    await resolveAppeal("ap-3", "approved");
    expect(unsuspendUser).toHaveBeenCalledWith("user-4");
  });

  it("does not restore anything when the appeal is rejected", async () => {
    await resolveAppeal("ap-1", "rejected");
    expect(restorePost).not.toHaveBeenCalled();
    expect(restoreComment).not.toHaveBeenCalled();
    expect(unsuspendUser).not.toHaveBeenCalled();
  });

  it("records who resolved the appeal and the new status", async () => {
    await resolveAppeal("ap-1", "rejected");
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: "rejected", resolved_by: ADMIN_ID }),
    );
  });

  it("does not mark the appeal approved when the restore fails", async () => {
    vi.mocked(restorePost).mockResolvedValueOnce({ error: "Post not found" });
    expect(await resolveAppeal("ap-1", "approved")).toEqual({ error: "Post not found" });
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it("surfaces an error when the status update fails", async () => {
    updateResult = { error: { message: "update failed" } };
    expect(await resolveAppeal("ap-1", "approved")).toEqual({ error: "update failed" });
  });
});

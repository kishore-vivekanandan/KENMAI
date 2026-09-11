/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import { logModerationAction } from "@/features/admin/moderation-log";

type Sb = ReturnType<typeof import("@/lib/supabase/server").createClient>;

describe("logModerationAction", () => {
  it("inserts a row with the mapped column names", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const supabase = { from: vi.fn(() => ({ insert })) } as unknown as Sb;

    await logModerationAction(supabase, {
      actorId: "admin-1",
      action: "post_removed",
      targetType: "post",
      targetId: "post-9",
      reportId: "rep-3",
      detail: "spam",
    });

    expect(supabase.from).toHaveBeenCalledWith("moderation_actions");
    expect(insert).toHaveBeenCalledWith({
      actor_id: "admin-1",
      action: "post_removed",
      target_type: "post",
      target_id: "post-9",
      report_id: "rep-3",
      detail: "spam",
    });
  });

  it("defaults reportId and detail to null when omitted", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const supabase = { from: vi.fn(() => ({ insert })) } as unknown as Sb;

    await logModerationAction(supabase, {
      actorId: "admin-1",
      action: "invite_added",
      targetType: "invite",
      targetId: "a@b.com",
    });

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ report_id: null, detail: null }),
    );
  });

  it("does not throw when the insert rejects (fail-open)", async () => {
    const insert = vi.fn().mockRejectedValue(new Error("db down"));
    const supabase = { from: vi.fn(() => ({ insert })) } as unknown as Sb;

    await expect(
      logModerationAction(supabase, {
        actorId: "admin-1",
        action: "user_suspended",
        targetType: "user",
        targetId: "u-2",
      }),
    ).resolves.toBeUndefined();
  });
});
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import { checkRateLimit, humanWindow } from "@/lib/rate-limit";
import type { RateLimitConfig } from "@/lib/constants";

const CFG: RateLimitConfig = {
  table: "posts",
  ownerColumn: "author_id",
  windowSeconds: 3600,
  max: 30,
  label: "posts",
};

/** Minimal thenable-self supabase mock whose count-query result is settable. */
function clientReturning(result: { count: number | null; error?: unknown }) {
  const self: Record<string, unknown> = {};
  const chain = () => self;
  for (const m of ["from", "select", "eq"]) self[m] = chain;
  self.gte = () => Promise.resolve({ error: null, ...result });
  return self as unknown as ReturnType<typeof import("@/lib/supabase/server").createClient>;
}

describe("checkRateLimit", () => {
  it("allows when the count is below the max", async () => {
    const result = await checkRateLimit(clientReturning({ count: 29 }), CFG, "u1");
    expect(result).toBeNull();
  });

  it("blocks at the boundary (count === max)", async () => {
    const result = await checkRateLimit(clientReturning({ count: 30 }), CFG, "u1");
    expect(result).not.toBeNull();
    expect(result?.error).toMatch(/too fast/i);
    expect(result?.error).toContain("30 posts");
    expect(result?.error).toContain("per hour");
  });

  it("blocks above the max", async () => {
    const result = await checkRateLimit(clientReturning({ count: 999 }), CFG, "u1");
    expect(result).not.toBeNull();
  });

  it("treats a null count as zero (allows)", async () => {
    const result = await checkRateLimit(clientReturning({ count: null }), CFG, "u1");
    expect(result).toBeNull();
  });

  it("fails open when the count query errors", async () => {
    const result = await checkRateLimit(
      clientReturning({ count: null, error: { message: "db down" } }),
      CFG,
      "u1",
    );
    expect(result).toBeNull();
  });

  it("queries the configured table, owner column, and a created_at window", async () => {
    const gte = vi.fn().mockResolvedValue({ count: 0, error: null });
    const eq = vi.fn(() => ({ gte }));
    const select = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ select }));
    const supabase = { from } as unknown as ReturnType<
      typeof import("@/lib/supabase/server").createClient
    >;

    await checkRateLimit(supabase, CFG, "u1");

    expect(from).toHaveBeenCalledWith("posts");
    expect(select).toHaveBeenCalledWith("id", { count: "exact", head: true });
    expect(eq).toHaveBeenCalledWith("author_id", "u1");
    expect(gte).toHaveBeenCalledWith("created_at", expect.any(String));
  });
});

describe("humanWindow", () => {
  it("maps common windows to human copy", () => {
    expect(humanWindow(60)).toBe("per minute");
    expect(humanWindow(3600)).toBe("per hour");
    expect(humanWindow(86400)).toBe("per day");
  });

  it("falls back to seconds for uncommon windows", () => {
    expect(humanWindow(10)).toBe("every 10s");
  });
});
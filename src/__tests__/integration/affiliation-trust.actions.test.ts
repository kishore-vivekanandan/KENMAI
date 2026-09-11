/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  seedVerifiedRoot,
  unseedVerifiedRoot,
} from "@/features/admin/affiliation-trust-actions";

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({ auth: vi.fn() }));
import { auth } from "@/auth";

const ADMIN_ID = "admin-1";

// Thenable-self mock. The affiliation lookup ends in maybeSingle(); the two
// updates (affiliations tier, profiles can_vouch) resolve to `mutationResult`.
// The moderation_actions insert is captured by logInsert.

let mutationResult: unknown = { error: null };
let affiliationRow: unknown = { data: { id: "aff-1" }, error: null };
const logInsert = vi.fn();

const self: Record<string, unknown> = {};
const chainFn = () => self;

function wireChain() {
  for (const m of ["select", "update", "eq"]) self[m] = chainFn;
  self.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(mutationResult).then(onFulfilled, onRejected);
  self.maybeSingle = () => Promise.resolve(affiliationRow);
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
  affiliationRow = { data: { id: "aff-1" }, error: null };
  wireChain();
  logInsert.mockResolvedValue({ error: null });
  revalidatePath.mockReset();
});

describe("seedVerifiedRoot", () => {
  it("rejects a non-admin without mutating or logging", async () => {
    vi.mocked(auth).mockResolvedValueOnce({ user: { id: "someone-else" } } as any);
    expect(await seedVerifiedRoot("u-2", "org-1")).toEqual({ error: "Unauthorized" });
    expect(logInsert).not.toHaveBeenCalled();
  });

  it("rejects when unauthenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null);
    expect(await seedVerifiedRoot("u-2", "org-1")).toEqual({ error: "Unauthorized" });
  });

  it("refuses to seed a member with no affiliation to that org", async () => {
    affiliationRow = { data: null, error: null };
    const result = await seedVerifiedRoot("u-2", "org-1");
    expect(result).toEqual({
      error: "That member has no affiliation to this organization to seed.",
    });
    expect(logInsert).not.toHaveBeenCalled();
  });

  it("seeds (T1 + can_vouch) and logs affiliation_seeded on success", async () => {
    expect(await seedVerifiedRoot("u-2", "org-1")).toEqual({ error: null });
    expect(logInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "affiliation_seeded",
        target_type: "affiliation",
        target_id: "aff-1",
      }),
    );
  });

  it("still succeeds when the audit-log write errors (fail-open)", async () => {
    logInsert.mockRejectedValueOnce(new Error("log down"));
    expect(await seedVerifiedRoot("u-2", "org-1")).toEqual({ error: null });
  });

  it("surfaces a mutation error", async () => {
    mutationResult = { error: { message: "update failed" } };
    expect(await seedVerifiedRoot("u-2", "org-1")).toEqual({ error: "update failed" });
  });
});

describe("unseedVerifiedRoot", () => {
  it("rejects a non-admin", async () => {
    vi.mocked(auth).mockResolvedValueOnce({ user: { id: "nope" } } as any);
    expect(await unseedVerifiedRoot("u-2", "org-1")).toEqual({ error: "Unauthorized" });
    expect(logInsert).not.toHaveBeenCalled();
  });

  it("demotes (T0 + revoke can_vouch) and logs affiliation_unseeded", async () => {
    expect(await unseedVerifiedRoot("u-2", "org-1")).toEqual({ error: null });
    expect(logInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "affiliation_unseeded",
        target_type: "affiliation",
        target_id: "aff-1",
      }),
    );
  });
});
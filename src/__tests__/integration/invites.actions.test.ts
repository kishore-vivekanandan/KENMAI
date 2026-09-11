/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { addInvite, removeInvite, listInvites } from "@/features/invites/admin-actions";

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

// ── Thenable-self Supabase mock ───────────────────────────────────────────────
let resolveWith: unknown = { data: [], error: null };
let lastUpsertPayload: Record<string, unknown> | null = null;
let lastUpsertOptions: Record<string, unknown> | null = null;
const eqCalls: [string, unknown][] = [];

const mockUpsert = vi.fn();

const self: Record<string, unknown> = {};
const chainFn = () => self;
const makeThen = () =>
  (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(resolveWith).then(onFulfilled, onRejected);

for (const m of ["from", "select", "delete", "order"]) self[m] = chainFn;
self.eq = (col: string, val: unknown) => { eqCalls.push([col, val]); return self; };
self.then = makeThen();
self.upsert = mockUpsert;

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

function setNonAdmin() {
  vi.mocked(auth).mockResolvedValueOnce({ user: { id: "someone-else" } } as never);
}
function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

beforeEach(() => {
  vi.clearAllMocks();
  // Admin id matches the mocked session's user id.
  vi.stubEnv("KAENMAI_ADMIN_PROFILE_ID", "user-1");
  vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as never);
  resolveWith = { data: [], error: null };
  self.then = makeThen();
  lastUpsertPayload = null;
  lastUpsertOptions = null;
  eqCalls.length = 0;
  mockUpsert.mockImplementation((payload: Record<string, unknown>, opts: Record<string, unknown>) => {
    lastUpsertPayload = payload;
    lastUpsertOptions = opts;
    return Promise.resolve({ error: null });
  });
});

describe("addInvite", () => {
  it("rejects an unauthenticated caller", async () => {
    setUnauthenticated();
    expect(await addInvite("a@b.com")).toEqual({ error: "Unauthorized" });
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it("rejects a non-admin caller", async () => {
    setNonAdmin();
    expect(await addInvite("a@b.com")).toEqual({ error: "Unauthorized" });
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it("rejects an invalid email without touching the DB", async () => {
    const res = await addInvite("not-an-email");
    expect(res.error).toMatch(/valid email/i);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it("normalizes the email and upserts idempotently", async () => {
    const res = await addInvite("  Foo@BAR.com ");
    expect(res).toEqual({ error: null });
    expect(lastUpsertPayload).toMatchObject({ email: "foo@bar.com", added_by: "user-1" });
    expect(lastUpsertOptions).toMatchObject({ onConflict: "email", ignoreDuplicates: true });
    expect(revalidatePath).toHaveBeenCalledWith("/admin");
  });

  it("returns the DB error message on failure", async () => {
    mockUpsert.mockResolvedValueOnce({ error: { message: "db down" } });
    expect(await addInvite("a@b.com")).toEqual({ error: "db down" });
  });
});

describe("removeInvite", () => {
  it("rejects a non-admin caller", async () => {
    setNonAdmin();
    expect(await removeInvite("a@b.com")).toEqual({ error: "Unauthorized" });
  });

  it("deletes by normalized email and revalidates", async () => {
    const res = await removeInvite("  Foo@BAR.com ");
    expect(res).toEqual({ error: null });
    expect(eqCalls).toContainEqual(["email", "foo@bar.com"]);
    expect(revalidatePath).toHaveBeenCalledWith("/admin");
  });

  it("removing a non-existent email is not an error", async () => {
    resolveWith = { error: null }; // delete of zero rows → no error
    expect(await removeInvite("ghost@example.com")).toEqual({ error: null });
  });
});

describe("listInvites", () => {
  it("returns [] for a non-admin caller", async () => {
    setNonAdmin();
    expect(await listInvites()).toEqual([]);
  });

  it("returns rows for the admin", async () => {
    resolveWith = { data: [{ id: "1", email: "a@b.com", created_at: "2026-01-01" }], error: null };
    const rows = await listInvites();
    expect(rows).toEqual([{ id: "1", email: "a@b.com", created_at: "2026-01-01" }]);
  });
});
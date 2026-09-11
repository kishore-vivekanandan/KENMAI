/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { joinVattam, leaveVattam } from "@/features/vattam/actions";

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

// ── Thenable self mock ────────────────────────────────────────────────────────

let resolveWith: unknown = { error: null };
let lastUpsertPayload: Record<string, unknown> | null = null;
let lastUpsertOptions: Record<string, unknown> | null = null;

const mockUpsert = vi.fn();

const self: Record<string, unknown> = {};
const chainFn = () => self;
const makeThen = () =>
  (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(resolveWith).then(onFulfilled, onRejected);

for (const m of ["from", "select", "delete", "eq", "neq", "or", "is", "order", "limit"]) {
  self[m] = chainFn;
}
self.then = makeThen();
self.upsert = mockUpsert;

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

function makeFormData(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as any);
  resolveWith = { error: null };
  self.then = makeThen();
  lastUpsertPayload = null;
  lastUpsertOptions = null;
  mockUpsert.mockImplementation(
    (payload: Record<string, unknown>, opts: Record<string, unknown>) => {
      lastUpsertPayload = payload;
      lastUpsertOptions = opts;
      return Promise.resolve({ error: null });
    }
  );
  revalidatePath.mockReset();
});

// ── joinVattam ────────────────────────────────────────────────────────────────

describe("joinVattam", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await joinVattam(undefined, makeFormData({ vattam_id: "v-1" }))).toEqual({
      error: "You must be signed in.",
    });
  });

  it("returns error when vattam_id is missing", async () => {
    expect(await joinVattam(undefined, makeFormData({}))).toEqual({
      error: "Missing vattam.",
    });
  });

  it("calls upsert with correct profile_id and vattam_id", async () => {
    await joinVattam(undefined, makeFormData({ vattam_id: "v-1", vattam_slug: "running" }));
    expect(lastUpsertPayload).toMatchObject({ profile_id: "user-1", vattam_id: "v-1" });
    expect(lastUpsertOptions).toEqual({ onConflict: "profile_id,vattam_id" });
  });

  it("parses can_help_with from comma-separated input", async () => {
    await joinVattam(
      undefined,
      makeFormData({ vattam_id: "v-1", can_help_with: "React, TypeScript, Testing" })
    );
    expect(lastUpsertPayload?.can_help_with).toEqual(["React", "TypeScript", "Testing"]);
  });

  it("sets can_help_with to [] when empty", async () => {
    await joinVattam(undefined, makeFormData({ vattam_id: "v-1", can_help_with: "" }));
    expect(lastUpsertPayload?.can_help_with).toEqual([]);
  });

  it("collects availability checkboxes", async () => {
    const fd = makeFormData({ vattam_id: "v-1" });
    fd.append("availability_questions", "on");
    fd.append("availability_mentorship", "on");
    await joinVattam(undefined, fd);
    expect(lastUpsertPayload?.availability).toEqual(
      expect.arrayContaining(["questions", "mentorship"])
    );
  });

  it("ignores invalid availability values", async () => {
    const fd = makeFormData({ vattam_id: "v-1" });
    fd.append("availability_hacking", "on");
    await joinVattam(undefined, fd);
    expect(lastUpsertPayload?.availability).toEqual([]);
  });

  it("revalidates /discovery and slug on success", async () => {
    await joinVattam(undefined, makeFormData({ vattam_id: "v-1", vattam_slug: "running" }));
    expect(revalidatePath).toHaveBeenCalledWith("/discovery");
    expect(revalidatePath).toHaveBeenCalledWith("/discovery/running");
  });

  it("only revalidates /discovery when slug is absent", async () => {
    await joinVattam(undefined, makeFormData({ vattam_id: "v-1" }));
    expect(revalidatePath).toHaveBeenCalledWith("/discovery");
    expect(revalidatePath).not.toHaveBeenCalledWith(expect.stringContaining("/discovery/"));
  });

  it("surfaces DB error", async () => {
    mockUpsert.mockResolvedValueOnce({ error: { message: "constraint violation" } });
    expect(await joinVattam(undefined, makeFormData({ vattam_id: "v-1" }))).toEqual({
      error: "constraint violation",
    });
  });

  it("returns { error: null } on success", async () => {
    expect(await joinVattam(undefined, makeFormData({ vattam_id: "v-1" }))).toEqual({
      error: null,
    });
  });
});

// ── leaveVattam ───────────────────────────────────────────────────────────────

describe("leaveVattam", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await leaveVattam("v-1", "running")).toEqual({ error: "You must be signed in." });
  });

  it("returns { error: null } on success", async () => {
    expect(await leaveVattam("v-1", "running")).toEqual({ error: null });
  });

  it("revalidates /discovery and slug on success", async () => {
    await leaveVattam("v-1", "running");
    expect(revalidatePath).toHaveBeenCalledWith("/discovery");
    expect(revalidatePath).toHaveBeenCalledWith("/discovery/running");
  });

  it("surfaces DB error", async () => {
    resolveWith = { error: { message: "not found" } };
    expect(await leaveVattam("v-1", "running")).toEqual({ error: "not found" });
  });
});
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { updateProfile, updateProfileSkills } from "@/features/profiles/actions";

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

// ── Thenable self mock ────────────────────────────────────────────────────────

const mockUpsert = vi.fn();
let lastUpsertPayload: Record<string, unknown> | null = null;

const self: Record<string, unknown> = {};
const chainFn = () => self;
const makeThen = () =>
  (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve({ error: null }).then(onFulfilled, onRejected);

for (const m of ["from", "select", "update", "delete", "eq"]) {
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
  self.then = makeThen();
  lastUpsertPayload = null;
  mockUpsert.mockImplementation((payload: Record<string, unknown>) => {
    lastUpsertPayload = payload;
    return Promise.resolve({ error: null });
  });
  revalidatePath.mockReset();
});

// ── updateProfile ─────────────────────────────────────────────────────────────

describe("updateProfile", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await updateProfile(undefined, makeFormData({ display_name: "Alice" }))).toEqual({
      error: "You must be signed in.",
    });
  });

  it("upserts with correct profile fields", async () => {
    await updateProfile(
      undefined,
      makeFormData({ display_name: "Alice", headline: "Engineer", location: "Chennai", bio: "Hello" })
    );
    expect(lastUpsertPayload).toMatchObject({
      id: "user-1",
      display_name: "Alice",
      headline: "Engineer",
      location: "Chennai",
      bio: "Hello",
    });
  });

  it("converts empty fields to null", async () => {
    await updateProfile(
      undefined,
      makeFormData({ display_name: "", headline: "  ", location: "", bio: "" })
    );
    expect(lastUpsertPayload).toMatchObject({
      display_name: null,
      headline: null,
      location: null,
      bio: null,
    });
  });

  it("revalidates /profile on success", async () => {
    await updateProfile(undefined, makeFormData({ display_name: "Alice" }));
    expect(revalidatePath).toHaveBeenCalledWith("/profile");
  });

  it("returns { error: null } on success", async () => {
    expect(await updateProfile(undefined, makeFormData({ display_name: "Alice" }))).toEqual({
      error: null,
    });
  });

  it("surfaces DB error", async () => {
    mockUpsert.mockResolvedValueOnce({ error: { message: "constraint error" } });
    expect(await updateProfile(undefined, makeFormData({ display_name: "Alice" }))).toEqual({
      error: "constraint error",
    });
  });
});

// ── updateProfileSkills ───────────────────────────────────────────────────────

describe("updateProfileSkills", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(
      await updateProfileSkills(undefined, makeFormData({ skills: "React", interests: "AI" }))
    ).toEqual({ error: "You must be signed in." });
  });

  it("parses comma-separated skills and interests", async () => {
    await updateProfileSkills(
      undefined,
      makeFormData({ skills: "React, TypeScript", interests: "AI, Running" })
    );
    expect(lastUpsertPayload).toMatchObject({
      profile_id: "user-1",
      skills: ["React", "TypeScript"],
      interests: ["AI", "Running"],
    });
  });

  it("trims whitespace and filters empty entries", async () => {
    await updateProfileSkills(
      undefined,
      makeFormData({ skills: " React ,  TypeScript , ", interests: " AI, , Running " })
    );
    expect(lastUpsertPayload).toMatchObject({
      skills: ["React", "TypeScript"],
      interests: ["AI", "Running"],
    });
  });

  it("sets empty arrays when fields are blank", async () => {
    await updateProfileSkills(undefined, makeFormData({ skills: "", interests: "" }));
    expect(lastUpsertPayload).toMatchObject({ skills: [], interests: [] });
  });

  it("revalidates /profile on success", async () => {
    await updateProfileSkills(undefined, makeFormData({ skills: "React", interests: "AI" }));
    expect(revalidatePath).toHaveBeenCalledWith("/profile");
  });

  it("returns { error: null } on success", async () => {
    expect(
      await updateProfileSkills(undefined, makeFormData({ skills: "React", interests: "AI" }))
    ).toEqual({ error: null });
  });
});
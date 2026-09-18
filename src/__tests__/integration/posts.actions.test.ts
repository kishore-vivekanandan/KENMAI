/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createPost, updatePost, deletePost, addComment, deleteComment, react } from "@/features/posts/actions";

// ── Mocks ─────────────────────────────────────────────────────────────────────

const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

// ── Thenable-self Supabase mock ───────────────────────────────────────────────
//
// `self` is a single object where every method returns `self`, making chains of
// any depth work. `self` is also thenable, so `await self.from(...).delete().eq(...)`
// resolves to `resolveWith`.
//
// Terminal mock fns (single, maybeSingle) are kept as vi.fn() so individual
// tests can override their resolved values.

let resolveWith: unknown = { error: null };
const mockSingle = vi.fn();
const mockMaybeSingle = vi.fn();
const mockUpsert = vi.fn();
const mockRpc = vi.fn();
// checkRateLimit ends its chain with .gte() — resolve it independently so the
// rate-limit count doesn't collide with insert/select results (resolveWith).
const mockGteResolution = vi.fn();

const self: Record<string, unknown> = {};
const chainFn = () => self;

function wireChain() {
  for (const m of [
    "from", "select", "insert", "update", "delete",
    "eq", "neq", "or", "is", "gt", "order", "limit", "ilike", "in",
  ]) {
    self[m] = chainFn;
  }
  self.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(resolveWith).then(onFulfilled, onRejected);
  self.gte = (..._args: unknown[]) => mockGteResolution();
  self.single = mockSingle;
  self.maybeSingle = mockMaybeSingle;
  self.upsert = mockUpsert;
  self.rpc = mockRpc;
}

wireChain();

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

// ── Helpers ───────────────────────────────────────────────────────────────────

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

/** Set the rate-limit window count returned by checkRateLimit's .gte query. */
function setRateCount(n: number) {
  mockGteResolution.mockResolvedValueOnce({ count: n, error: null });
}

function makeFormData(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { id: "user-1" } } as any);
  // Default resolveWith carries a T1 affiliation count of 1 so the Kalam-intent
  // gate (createPost) passes by default; gate-specific tests override to 0.
  // Other .eq()-terminated awaits ignore `count`, so this is harmless for them.
  resolveWith = { count: 1, error: null };
  wireChain();
  mockSingle.mockResolvedValue({ data: { id: "post-1" }, error: null });
  mockMaybeSingle.mockResolvedValue({ data: null, error: null });
  mockUpsert.mockResolvedValue({ error: null });
  mockRpc.mockResolvedValue({ data: [], error: null });
  mockGteResolution.mockResolvedValue({ count: 0, error: null });
  revalidatePath.mockReset();
});

// ── createPost ────────────────────────────────────────────────────────────────

describe("createPost", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await createPost(undefined, makeFormData({ body: "hello" }))).toEqual({
      error: "You must be signed in.",
    });
  });

  it("returns error for empty body", async () => {
    expect(await createPost(undefined, makeFormData({ body: "" }))).toEqual({
      error: "Write something first.",
    });
  });

  it("returns error for whitespace-only body", async () => {
    expect(await createPost(undefined, makeFormData({ body: "   " }))).toEqual({
      error: "Write something first.",
    });
  });

  it("returns error for HTML body with no visible text", async () => {
    expect(await createPost(undefined, makeFormData({ body: "<p>   </p>" }))).toEqual({
      error: "Write something first.",
    });
  });

  it("returns error when HTML plain text exceeds 10000 chars", async () => {
    const longText = "a".repeat(10001);
    expect(await createPost(undefined, makeFormData({ body: `<p>${longText}</p>` }))).toEqual({
      error: "Post exceeds 10000 characters.",
    });
  });

  it("returns error when no vattam tagged", async () => {
    expect(await createPost(undefined, makeFormData({ body: "hello", vattam_ids: "" }))).toEqual({
      error: "Tag at least one Vattam with # or a topic with ##.",
    });
  });

  it("surfaces DB error from insert→single", async () => {
    mockSingle.mockResolvedValueOnce({ data: null, error: { message: "DB exploded" } });
    expect(await createPost(undefined, makeFormData({ body: "hello", vattam_ids: "v1" }))).toEqual({
      error: "DB exploded",
    });
  });

  it("returns { error: null } on success", async () => {
    expect(await createPost(undefined, makeFormData({ body: "hello world", vattam_ids: "v1" }))).toEqual({
      error: null,
    });
  });

  it("returns a rate-limit error and does not insert when too many recent posts", async () => {
    setRateCount(30);
    const result = await createPost(undefined, makeFormData({ body: "hello", vattam_ids: "v1" }));
    expect(result.error).toMatch(/too fast/i);
    expect(mockSingle).not.toHaveBeenCalled();
  });

  it("proceeds when the rate-limit count query errors (fail-open)", async () => {
    mockGteResolution.mockResolvedValueOnce({ count: null, error: { message: "db down" } });
    expect(await createPost(undefined, makeFormData({ body: "hello", vattam_ids: "v1" }))).toEqual({
      error: null,
    });
    expect(mockSingle).toHaveBeenCalled();
  });

  it("revalidates /feed on success", async () => {
    await createPost(undefined, makeFormData({ body: "hello world", vattam_ids: "v1" }));
    expect(revalidatePath).toHaveBeenCalledWith("/feed");
  });

  it("succeeds with vattam_ids provided", async () => {
    expect(
      await createPost(undefined, makeFormData({ body: "hello", vattam_ids: "v1,v2" }))
    ).toEqual({ error: null });
  });

  it("returns error without vattam_ids", async () => {
    expect(
      await createPost(undefined, makeFormData({ body: "hello", vattam_ids: "" }))
    ).toEqual({ error: "Tag at least one Vattam with # or a topic with ##." });
  });

  it("persists a valid Kalam intent on the post", async () => {
    const insertSpy = vi.fn(() => self);
    self.insert = insertSpy as unknown as typeof self.insert;
    await createPost(undefined, makeFormData({ body: "help?", vattam_ids: "v1", intent: "ask" }));
    // The posts insert is the first insert call; assert intent flows through.
    expect(insertSpy).toHaveBeenCalledWith(
      expect.objectContaining({ author_id: "user-1", intent: "ask" })
    );
    self.insert = chainFn as unknown as typeof self.insert;
  });

  it("stores intent as null when absent or invalid", async () => {
    const insertSpy = vi.fn(() => self);
    self.insert = insertSpy as unknown as typeof self.insert;
    await createPost(undefined, makeFormData({ body: "hi", vattam_ids: "v1", intent: "bogus" }));
    expect(insertSpy).toHaveBeenCalledWith(expect.objectContaining({ intent: null }));
    self.insert = chainFn as unknown as typeof self.insert;
  });

  it("blocks an intent-typed post when the author has no T1 affiliation", async () => {
    resolveWith = { count: 0, error: null }; // no confirmed affiliation
    const result = await createPost(undefined, makeFormData({ body: "help?", vattam_ids: "v1", intent: "ask" }));
    expect(result).toEqual(
      expect.objectContaining({ error: expect.stringMatching(/confirmed affiliation/i) }),
    );
  });

  it("allows a PLAIN tagged post even with no T1 affiliation (gate only bites intent)", async () => {
    resolveWith = { count: 0, error: null };
    const result = await createPost(undefined, makeFormData({ body: "just sharing", vattam_ids: "v1" }));
    expect(result).toEqual({ error: null });
  });

  it("allows an intent-typed post when the author has a T1 affiliation", async () => {
    resolveWith = { count: 1, error: null };
    const result = await createPost(undefined, makeFormData({ body: "help?", vattam_ids: "v1", intent: "ask" }));
    expect(result).toEqual({ error: null });
  });

  it("looks up Kalam match recipients for an Ask post", async () => {
    await createPost(undefined, makeFormData({ body: "need help", vattam_ids: "v1", intent: "ask" }));
    expect(mockRpc).toHaveBeenCalledWith(
      "kalam_match_recipients",
      expect.objectContaining({ p_author_id: "user-1", p_vattam_id: "v1", p_intent: "ask" })
    );
  });

  it("does not look up Kalam matches for a Share post", async () => {
    await createPost(undefined, makeFormData({ body: "fyi", vattam_ids: "v1", intent: "share" }));
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("accepts a ##topic tag alone (its parent Vattam satisfies the requirement)", async () => {
    const topics = JSON.stringify([{ vattamId: "v-ent", label: "Startups" }]);
    expect(
      await createPost(undefined, makeFormData({ body: "building something", vattam_ids: "", topics }))
    ).toEqual({ error: null });
  });

  it("tags the post to the topic's parent Vattam and records the topic", async () => {
    // Record (table, insertedRows) pairs so we can assert both writes.
    const inserts: { table: string; rows: unknown }[] = [];
    let currentTable = "";
    self.from = ((table: string) => { currentTable = table; return self; }) as typeof self.from;
    self.insert = ((rows: unknown) => { inserts.push({ table: currentTable, rows }); return self; }) as typeof self.insert;

    const topics = JSON.stringify([{ vattamId: "v-ent", label: "Startups" }]);
    await createPost(undefined, makeFormData({ body: "idea", vattam_ids: "", topics }));

    const postVattams = inserts.find((i) => i.table === "post_vattams");
    expect(postVattams?.rows).toEqual([{ post_id: "post-1", vattam_id: "v-ent" }]);

    const postTopics = inserts.find((i) => i.table === "post_topics");
    expect(postTopics?.rows).toEqual([{ post_id: "post-1", vattam_id: "v-ent", topic: "Startups" }]);

    self.from = chainFn as typeof self.from;
    self.insert = chainFn as typeof self.insert;
  });

  it("dedupes a topic parent that is also an explicit #Vattam tag", async () => {
    const inserts: { table: string; rows: unknown }[] = [];
    let currentTable = "";
    self.from = ((table: string) => { currentTable = table; return self; }) as typeof self.from;
    self.insert = ((rows: unknown) => { inserts.push({ table: currentTable, rows }); return self; }) as typeof self.insert;

    const topics = JSON.stringify([{ vattamId: "v1", label: "Running" }]);
    await createPost(undefined, makeFormData({ body: "run", vattam_ids: "v1", topics }));

    const postVattams = inserts.find((i) => i.table === "post_vattams");
    // v1 appears once, not twice.
    expect(postVattams?.rows).toEqual([{ post_id: "post-1", vattam_id: "v1" }]);

    self.from = chainFn as typeof self.from;
    self.insert = chainFn as typeof self.insert;
  });
});

// ── deletePost ────────────────────────────────────────────────────────────────

describe("deletePost", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await deletePost("post-1")).toEqual({ error: "You must be signed in." });
  });

  it("returns { error: null } on success", async () => {
    expect(await deletePost("post-1")).toEqual({ error: null });
  });

  it("revalidates /feed on success", async () => {
    await deletePost("post-1");
    expect(revalidatePath).toHaveBeenCalledWith("/feed");
  });

  it("surfaces DB error", async () => {
    resolveWith = { error: { message: "not found" } };
    expect(await deletePost("post-1")).toEqual({ error: "not found" });
  });
});

// ── updatePost ──────────────────────────────────────────────────────────────

describe("updatePost", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await updatePost("post-1", "hello", ["v1"])).toEqual({ error: "You must be signed in." });
  });

  it("returns { error: null } on success", async () => {
    expect(await updatePost("post-1", "hello", ["v1"])).toEqual({ error: null });
  });

  it("replaces post_topics: deletes existing then inserts the new topic rows", async () => {
    const inserts: { table: string; rows: unknown }[] = [];
    const deletes: string[] = [];
    let currentTable = "";
    self.from = ((table: string) => { currentTable = table; return self; }) as typeof self.from;
    self.insert = ((rows: unknown) => { inserts.push({ table: currentTable, rows }); return self; }) as typeof self.insert;
    self.delete = (() => { deletes.push(currentTable); return self; }) as typeof self.delete;

    await updatePost("post-1", "idea", ["v-ent"], [{ vattamId: "v-ent", label: "Startups" }]);

    expect(deletes).toContain("post_topics");
    const postTopics = inserts.find((i) => i.table === "post_topics");
    expect(postTopics?.rows).toEqual([{ post_id: "post-1", vattam_id: "v-ent", topic: "Startups" }]);

    self.from = chainFn as typeof self.from;
    self.insert = chainFn as typeof self.insert;
    self.delete = chainFn as typeof self.delete;
  });

  it("folds a topic's parent into post_vattams when no explicit #Vattam is given", async () => {
    const inserts: { table: string; rows: unknown }[] = [];
    let currentTable = "";
    self.from = ((table: string) => { currentTable = table; return self; }) as typeof self.from;
    self.insert = ((rows: unknown) => { inserts.push({ table: currentTable, rows }); return self; }) as typeof self.insert;

    await updatePost("post-1", "idea", [], [{ vattamId: "v-ent", label: "SaaS" }]);

    const postVattams = inserts.find((i) => i.table === "post_vattams");
    expect(postVattams?.rows).toEqual([{ post_id: "post-1", vattam_id: "v-ent" }]);

    self.from = chainFn as typeof self.from;
    self.insert = chainFn as typeof self.insert;
  });
});

// ── addComment ────────────────────────────────────────────────────────────────

describe("addComment", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await addComment("post-1", "comment")).toEqual({ error: "You must be signed in." });
  });

  it("returns error for empty comment", async () => {
    expect(await addComment("post-1", "")).toEqual({ error: "Write something first." });
  });

  it("returns error for whitespace-only comment", async () => {
    expect(await addComment("post-1", "   ")).toEqual({ error: "Write something first." });
  });

  it("returns { error: null } on success", async () => {
    expect(await addComment("post-1", "great post")).toEqual({ error: null });
  });

  it("revalidates feed and post path on success", async () => {
    await addComment("post-1", "great post");
    expect(revalidatePath).toHaveBeenCalledWith("/feed/post-1");
    expect(revalidatePath).toHaveBeenCalledWith("/feed");
  });

  it("surfaces DB error", async () => {
    resolveWith = { error: { message: "insert failed" } };
    expect(await addComment("post-1", "hi")).toEqual({ error: "insert failed" });
  });

  it("returns a rate-limit error and does not revalidate when too many recent comments", async () => {
    setRateCount(20);
    const result = await addComment("post-1", "great post");
    expect(result.error).toMatch(/too fast/i);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("proceeds when the rate-limit count query errors (fail-open)", async () => {
    mockGteResolution.mockResolvedValueOnce({ count: null, error: { message: "db down" } });
    expect(await addComment("post-1", "great post")).toEqual({ error: null });
  });
});

// ── deleteComment ─────────────────────────────────────────────────────────────

describe("deleteComment", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await deleteComment("c-1", "post-1")).toEqual({ error: "You must be signed in." });
  });

  it("returns { error: null } on success", async () => {
    expect(await deleteComment("c-1", "post-1")).toEqual({ error: null });
  });

  it("revalidates the post path", async () => {
    await deleteComment("c-1", "post-1");
    expect(revalidatePath).toHaveBeenCalledWith("/feed/post-1");
  });
});

// ── react ─────────────────────────────────────────────────────────────────────

describe("react", () => {
  it("returns error when unauthenticated", async () => {
    setUnauthenticated();
    expect(await react("post-1", "like")).toEqual({ error: "You must be signed in." });
  });

  it("returns error for unknown reaction kind", async () => {
    expect(await react("post-1", "thumbsup" as any)).toEqual({ error: "Unknown reaction." });
  });

  it("inserts when no existing reaction", async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    expect(await react("post-1", "like")).toEqual({ error: null });
  });

  it("deletes (toggle off) when same reaction kind", async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: { id: "r-1", kind: "like" }, error: null });
    expect(await react("post-1", "like")).toEqual({ error: null });
  });

  it("updates when different reaction kind", async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: { id: "r-1", kind: "like" }, error: null });
    expect(await react("post-1", "celebrate")).toEqual({ error: null });
  });

  it("revalidates feed and post on success", async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await react("post-1", "like");
    expect(revalidatePath).toHaveBeenCalledWith("/feed");
    expect(revalidatePath).toHaveBeenCalledWith("/feed/post-1");
  });

  it("accepts all four valid reaction kinds", async () => {
    for (const kind of ["like", "celebrate", "insightful", "support"] as const) {
      mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
      expect(await react("post-1", kind)).toEqual({ error: null });
    }
  });
});
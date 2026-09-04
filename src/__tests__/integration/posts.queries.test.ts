import { describe, it, expect, vi, beforeEach } from "vitest";
import { getPost, getPublicPost, getComments } from "@/features/posts/queries";

// Thenable-self mock. getPost/getPublicPost end their post lookup on
// .maybeSingle(); the follow-up count/reaction chains resolve via `self`.
let postResult: { data: unknown; error: unknown } = { data: null, error: null };
let commentsResult: { data: unknown; error: unknown } = { data: [], error: null };

const mockMaybeSingle = vi.fn();
const self: Record<string, unknown> = {};
const chainFn = () => self;

function wire() {
  for (const m of ["select", "eq", "is", "order", "in"]) self[m] = chainFn;
  // from() differentiates comments (returns a thenable resolving to commentsResult)
  // from everything else (thenable resolving to a benign count).
  self.from = (table: string) => {
    if (table === "comments") {
      return {
        select: () => ({
          eq: () => ({
            is: () => ({
              order: () => Promise.resolve(commentsResult),
              then: (r: (v: unknown) => unknown) => Promise.resolve({ count: 0, error: null }).then(r),
            }),
          }),
        }),
      };
    }
    return self;
  };
  self.maybeSingle = mockMaybeSingle;
  self.then = (r: (v: unknown) => unknown) => Promise.resolve({ count: 0, data: null, error: null }).then(r);
}
wire();

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

beforeEach(() => {
  vi.clearAllMocks();
  wire();
  mockMaybeSingle.mockImplementation(() => Promise.resolve(postResult));
});

describe("getPost — suspended author", () => {
  it("returns null when the post's author is suspended (and viewer isn't the author)", async () => {
    postResult = { data: { id: "p1", author_id: "susp", body: "hi", intent: null, created_at: "t", author: { display_name: "S", avatar_url: null, account_status: "suspended" } }, error: null };
    expect(await getPost("p1", "viewer")).toBeNull();
  });

  it("returns the post to the author themselves even if suspended", async () => {
    postResult = { data: { id: "p1", author_id: "susp", body: "hi", intent: null, created_at: "t", author: { display_name: "S", avatar_url: null, account_status: "suspended" } }, error: null };
    const post = await getPost("p1", "susp");
    expect(post).not.toBeNull();
  });

  it("returns the post when the author is active", async () => {
    postResult = { data: { id: "p1", author_id: "a", body: "hi", intent: null, created_at: "t", author: { display_name: "A", avatar_url: null, account_status: "active" } }, error: null };
    const post = await getPost("p1", "viewer");
    expect(post).not.toBeNull();
  });
});

describe("getPublicPost — suspended author", () => {
  it("returns null for a suspended author's post", async () => {
    postResult = { data: { id: "p1", author_id: "susp", body: "hi", intent: null, created_at: "t", author: { display_name: "S", avatar_url: null, account_status: "suspended" } }, error: null };
    expect(await getPublicPost("p1")).toBeNull();
  });
});

describe("getComments — suspended author", () => {
  it("drops comments authored by a suspended user", async () => {
    commentsResult = {
      data: [
        { id: "c1", post_id: "p1", author_id: "a", body: "ok", created_at: "t", author: { id: "a", display_name: "A", avatar_url: null, account_status: "active" } },
        { id: "c2", post_id: "p1", author_id: "s", body: "bad", created_at: "t", author: { id: "s", display_name: "S", avatar_url: null, account_status: "suspended" } },
      ],
      error: null,
    };
    const comments = await getComments("p1");
    const ids = comments.map((c) => c.id);
    expect(ids).toContain("c1");
    expect(ids).not.toContain("c2");
  });
});

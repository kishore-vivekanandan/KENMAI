/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { getPost, getPublicPost, getComments, getPostsByUser } from "@/features/posts/queries";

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
      // getComments now ends on .eq().order() (no .is() — removed-comment
      // filtering moved to JS). getPost/getPostsByUser still count comments via
      // .eq().is("removed_at", null) → thenable. Support both after .eq().
      return {
        select: () => ({
          eq: () => ({
            order: () => Promise.resolve(commentsResult),
            is: () => ({
              then: (r: (v: unknown) => unknown) => Promise.resolve({ count: 0, error: null }).then(r),
            }),
            then: (r: (v: unknown) => unknown) => Promise.resolve({ count: 0, error: null }).then(r),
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

describe("getPost — removed content", () => {
  it("hides a removed post from a non-author viewer", async () => {
    postResult = { data: { id: "p1", author_id: "a", body: "hi", intent: null, created_at: "t", removed_at: "2026-09-10", removed_reason: "spam", author: { display_name: "A", avatar_url: null, account_status: "active" } }, error: null };
    expect(await getPost("p1", "viewer")).toBeNull();
  });

  it("shows a removed post to its author, with the removal reason", async () => {
    postResult = { data: { id: "p1", author_id: "a", body: "hi", intent: null, created_at: "t", removed_at: "2026-09-10", removed_reason: "spam", author: { display_name: "A", avatar_url: null, account_status: "active" } }, error: null };
    const post = await getPost("p1", "a");
    expect(post).not.toBeNull();
    expect(post?.removed_at).toBe("2026-09-10");
    expect(post?.removed_reason).toBe("spam");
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
    const comments = await getComments("p1", "viewer");
    const ids = comments.map((c) => c.id);
    expect(ids).toContain("c1");
    expect(ids).not.toContain("c2");
  });

  it("hides a removed comment from a viewer who isn't its author", async () => {
    commentsResult = {
      data: [
        { id: "c1", post_id: "p1", author_id: "a", body: "ok", created_at: "t", removed_at: null, author: { id: "a", display_name: "A", avatar_url: null, account_status: "active" } },
        { id: "c2", post_id: "p1", author_id: "b", body: "gone", created_at: "t", removed_at: "2026-09-15", removed_reason: "spam", author: { id: "b", display_name: "B", avatar_url: null, account_status: "active" } },
      ],
      error: null,
    };
    const ids = (await getComments("p1", "viewer")).map((c) => c.id);
    expect(ids).toContain("c1");
    expect(ids).not.toContain("c2");
  });

  it("shows a removed comment to its author, with the reason", async () => {
    commentsResult = {
      data: [
        { id: "c2", post_id: "p1", author_id: "b", body: "gone", created_at: "t", removed_at: "2026-09-15", removed_reason: "spam", author: { id: "b", display_name: "B", avatar_url: null, account_status: "active" } },
      ],
      error: null,
    };
    const comments = await getComments("p1", "b");
    expect(comments).toHaveLength(1);
    expect(comments[0].removed_at).toBe("2026-09-15");
    expect(comments[0].removed_reason).toBe("spam");
  });
});

describe("getPostsByUser", () => {
  // The posts select ends on .order(); count queries and getVerifiedProfileIds
  // end on .in(). Differentiate by table so the posts array is controllable while
  // everything else resolves benignly.
  let postsResult: { data: unknown; error: unknown } = { data: [], error: null };

  function wirePostsByUser() {
    for (const m of ["select", "eq", "is", "in"]) self[m] = chainFn;
    self.order = () => Promise.resolve(postsResult);
    self.from = (table: string) => {
      if (table === "posts") {
        return { select: () => ({ eq: () => ({ order: () => Promise.resolve(postsResult) }) }) };
      }
      return self; // comments / reactions / affiliations → benign { data: null }
    };
    self.then = (r: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(r);
  }

  beforeEach(() => wirePostsByUser());

  it("maps the vattams embed via the `vattams` relationship, newest first", async () => {
    postsResult = {
      data: [
        {
          id: "p1", author_id: "author", body: "hello", intent: null, created_at: "2026-09-06",
          author: { display_name: "Author", avatar_url: null, account_status: "active" },
          post_vattams: [{ vattams: { id: "v1", name: "Technology", emoji: "💻", slug: "technology" } }],
        },
      ],
      error: null,
    };
    const posts = await getPostsByUser("author", "viewer");
    expect(posts).toHaveLength(1);
    expect(posts[0].id).toBe("p1");
    expect(posts[0].vattam_tags).toEqual([{ id: "v1", name: "Technology", emoji: "💻", slug: "technology" }]);
  });

  it("returns an empty array when the author has no posts", async () => {
    postsResult = { data: [], error: null };
    expect(await getPostsByUser("author", "viewer")).toEqual([]);
  });

  it("tolerates a post with no vattam tags (empty post_vattams)", async () => {
    postsResult = {
      data: [{
        id: "p2", author_id: "author", body: "untagged", intent: null, created_at: "2026-09-05",
        author: { display_name: "Author", avatar_url: null, account_status: "active" },
        post_vattams: [],
      }],
      error: null,
    };
    const posts = await getPostsByUser("author", "viewer");
    expect(posts[0].vattam_tags).toEqual([]);
  });

  it("throws when the posts query errors (surfaces DB failures, not silent empty)", async () => {
    postsResult = { data: null, error: { message: "boom" } };
    await expect(getPostsByUser("author", "viewer")).rejects.toBeTruthy();
  });

  it("hides a removed post from a viewer who isn't the author", async () => {
    postsResult = {
      data: [{
        id: "p1", author_id: "author", body: "gone", intent: null, created_at: "2026-09-06",
        removed_at: "2026-09-07", removed_reason: "spam",
        author: { display_name: "Author", avatar_url: null, account_status: "active" },
        post_vattams: [],
      }],
      error: null,
    };
    expect(await getPostsByUser("author", "viewer")).toEqual([]);
  });

  it("shows the author their own removed post with the removal reason", async () => {
    postsResult = {
      data: [{
        id: "p1", author_id: "author", body: "gone", intent: null, created_at: "2026-09-06",
        removed_at: "2026-09-07", removed_reason: "spam",
        author: { display_name: "Author", avatar_url: null, account_status: "active" },
        post_vattams: [],
      }],
      error: null,
    };
    const posts = await getPostsByUser("author", "author");
    expect(posts).toHaveLength(1);
    expect(posts[0].removed_at).toBe("2026-09-07");
    expect(posts[0].removed_reason).toBe("spam");
  });
});
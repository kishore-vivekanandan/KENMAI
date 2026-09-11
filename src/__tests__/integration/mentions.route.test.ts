/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/mentions/route";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
import { auth } from "@/auth";

let queryResult: unknown = { data: [], error: null };
const self: Record<string, unknown> = {};
const chainFn = () => self;
for (const m of ["from", "select", "eq"]) self[m] = chainFn;
self.or = () => Promise.resolve(queryResult);

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

function req(q = "") {
  return new Request(`https://x/api/mentions?q=${encodeURIComponent(q)}`) as never;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: { id: "me" } } as any);
  queryResult = { data: [], error: null };
});

describe("GET /api/mentions", () => {
  it("excludes a suspended connection from mention suggestions", async () => {
    queryResult = {
      data: [
        { requester_id: "me", addressee_id: "active-1",
          requester: { id: "me", display_name: "Me", avatar_url: null, account_status: "active" },
          addressee: { id: "active-1", display_name: "Active One", avatar_url: null, account_status: "active" } },
        { requester_id: "me", addressee_id: "suspended-1",
          requester: { id: "me", display_name: "Me", avatar_url: null, account_status: "active" },
          addressee: { id: "suspended-1", display_name: "Suspended One", avatar_url: null, account_status: "suspended" } },
      ],
      error: null,
    };

    const res = await GET(req());
    const body = await res.json();

    const ids = body.map((c: { id: string }) => c.id);
    expect(ids).toContain("active-1");
    expect(ids).not.toContain("suspended-1");
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null);
    const res = await GET(req());
    expect(res.status).toBe(401);
  });
});
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/admin/members/route";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
import { auth } from "@/auth";

const ADMIN_ID = "admin-1";

// Thenable-self mock. The members query ends in .ilike().limit(); the
// affiliations query ends in .in(). Both resolve to `resolveWith` unless the
// terminal is overridden. We drive two calls with a queue.
let memberResult: unknown = { data: [], error: null };
let affResult: unknown = { data: [], error: null };

const self: Record<string, unknown> = {};
const chainFn = () => self;

function wireChain() {
  for (const m of ["from", "select", "eq", "ilike"]) self[m] = chainFn;
  // Terminal calls resolve per-table.
  self.limit = () => Promise.resolve(memberResult); // profiles search
  self.in = () => Promise.resolve(affResult); // affiliations lookup
}

wireChain();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

function req(q: string) {
  return { url: `http://x/api/admin/members?q=${encodeURIComponent(q)}` } as never;
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.KAENMAI_ADMIN_PROFILE_ID = ADMIN_ID;
  vi.mocked(auth).mockResolvedValue({ user: { id: ADMIN_ID } } as never);
  wireChain();
  memberResult = { data: [], error: null };
  affResult = { data: [], error: null };
});

describe("GET /api/admin/members", () => {
  it("404s for a non-admin", async () => {
    vi.mocked(auth).mockResolvedValueOnce({ user: { id: "someone" } } as never);
    const res = await GET(req("ravi"));
    expect(res.status).toBe(404);
  });

  it("404s when unauthenticated", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null);
    const res = await GET(req("ravi"));
    expect(res.status).toBe(404);
  });

  it("returns [] for an empty query", async () => {
    const res = await GET(req(""));
    expect(await res.json()).toEqual([]);
  });

  it("returns [] when no member matches", async () => {
    memberResult = { data: [], error: null };
    const res = await GET(req("zzz"));
    expect(await res.json()).toEqual([]);
  });

  it("returns matching members with their affiliations attached", async () => {
    memberResult = { data: [{ id: "u-1", display_name: "Ravi", avatar_url: null }], error: null };
    affResult = {
      data: [
        { id: "aff-1", profile_id: "u-1", organization_id: "org-sap", verification_tier: "T0", organizations: { name: "SAP" } },
        { id: "aff-2", profile_id: "u-1", organization_id: "org-iit", verification_tier: "T1", organizations: { name: "IIT" } },
      ],
      error: null,
    };
    const res = await GET(req("rav"));
    const body = await res.json();
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({ id: "u-1", display_name: "Ravi" });
    expect(body[0].affiliations).toEqual([
      { affiliation_id: "aff-1", organization_id: "org-sap", organization_name: "SAP", verification_tier: "T0" },
      { affiliation_id: "aff-2", organization_id: "org-iit", organization_name: "IIT", verification_tier: "T1" },
    ]);
  });

  it("returns a member with an empty affiliations array when they have none", async () => {
    memberResult = { data: [{ id: "u-2", display_name: "Priya", avatar_url: null }], error: null };
    affResult = { data: [], error: null };
    const res = await GET(req("pri"));
    const body = await res.json();
    expect(body[0]).toMatchObject({ id: "u-2", affiliations: [] });
  });
});
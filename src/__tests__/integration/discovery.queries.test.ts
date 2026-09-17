import { describe, it, expect, vi, beforeEach } from "vitest";
import { getPeopleWithSharedPast } from "@/features/discovery/queries";

// ── Thenable-self Supabase mock ────────────────────────────────────────────────────────
// getPeopleWithSharedPast issues two calls: the RPC (people_with_shared_affiliations)
// then a .from("affiliations") lookup to enrich is_verified. The mock routes each to
// its own queued resolution so we can assert the enrichment.

let rpcResult: unknown = { data: [], error: null };
let verifiedResult: unknown = { data: [], error: null };
const self: Record<string, unknown> = {};

self.rpc = vi.fn().mockImplementation(() => ({
  then: (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(rpcResult).then(onFulfilled, onRejected),
}));

// .from(...).select(...).eq(...).in(...) → resolves to verifiedResult
self.from = vi.fn().mockReturnValue(self);
self.select = vi.fn().mockReturnValue(self);
self.eq = vi.fn().mockReturnValue(self);
self.in = vi.fn().mockImplementation(() => ({
  then: (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(verifiedResult).then(onFulfilled, onRejected),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

beforeEach(() => {
  vi.clearAllMocks();
  rpcResult = { data: [], error: null };
  verifiedResult = { data: [], error: null };
});

describe("Discovery Queries - Integration", () => {
  describe("getPeopleWithSharedPast", () => {
    it("returns people with the full ranking shape including shared_vouches", async () => {
      rpcResult = {
        data: [
          {
            profile_id: "user-2",
            display_name: "Bob",
            headline: "Engineer",
            avatar_url: "url1",
            shared_count: 2,
            shared_org_names: ["Org A", "Org B"],
            shared_vouches: 3,
            matching_skills: ["React", "TypeScript"],
            shared_vattam_names: ["Technology"],
            matching_topics: ["AI"],
            value_score: 15,
            last_active_at: "2026-01-01",
            presence_enabled: true,
          },
        ],
        error: null,
      };

      const result = await getPeopleWithSharedPast("user-1");

      expect(result).toHaveLength(1);
      expect(result[0].profile_id).toBe("user-2");
      expect(result[0].shared_vouches).toBe(3);
      expect(result[0].value_score).toBe(15);
      expect(result[0].matching_skills).toContain("React");
      expect(result[0].shared_vattam_names).toEqual(["Technology"]);
      expect(result[0].matching_topics).toEqual(["AI"]);
    });

    it("passes through empty shared-vattam and want-to-learn signals", async () => {
      rpcResult = {
        data: [
          {
            profile_id: "user-2",
            display_name: "Bob",
            headline: null,
            avatar_url: null,
            shared_count: 1,
            shared_org_names: ["Org A"],
            shared_vouches: 0,
            matching_skills: [],
            shared_vattam_names: [],
            matching_topics: [],
            value_score: 1,
            last_active_at: null,
            presence_enabled: false,
          },
        ],
        error: null,
      };

      const result = await getPeopleWithSharedPast("user-1");

      expect(result[0].shared_vattam_names).toEqual([]);
      expect(result[0].matching_topics).toEqual([]);
    });

    it("enriches is_verified from the caller's T1 affiliations", async () => {
      rpcResult = {
        data: [
          { profile_id: "user-2", display_name: "Bob", headline: null, avatar_url: null, shared_count: 1, shared_org_names: ["Org A"], shared_vouches: 0, matching_skills: [], shared_vattam_names: ["Books"], matching_topics: [], value_score: 2, last_active_at: null, presence_enabled: true },
          { profile_id: "user-3", display_name: "Cara", headline: null, avatar_url: null, shared_count: 1, shared_org_names: ["Org A"], shared_vouches: 0, matching_skills: [], shared_vattam_names: [], matching_topics: ["AI/ML"], value_score: 6, last_active_at: null, presence_enabled: true },
        ],
        error: null,
      };
      verifiedResult = { data: [{ profile_id: "user-2" }], error: null };

      const result = await getPeopleWithSharedPast("user-1");

      expect(result.find((p) => p.profile_id === "user-2")?.is_verified).toBe(true);
      expect(result.find((p) => p.profile_id === "user-3")?.is_verified).toBe(false);
    });

    it("returns empty array when no shared affiliations exist", async () => {
      rpcResult = { data: [], error: null };

      const result = await getPeopleWithSharedPast("user-1");
      expect(result).toEqual([]);
    });

    it("throws when the RPC fails", async () => {
      rpcResult = { data: null, error: { message: "Database connection failed" } };

      await expect(getPeopleWithSharedPast("user-1")).rejects.toThrow("Database connection failed");
    });
  });
});

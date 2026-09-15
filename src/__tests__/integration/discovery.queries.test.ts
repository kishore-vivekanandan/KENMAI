import { describe, it, expect, vi, beforeEach } from "vitest";
import { getPeopleWithSharedPast } from "@/features/discovery/queries";

// ── Thenable-self Supabase mock ────────────────────────────────────────────────────────

let resolveWith: unknown = { data: [], error: null };
const self: Record<string, unknown> = {};
const makeThen = () =>
  (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(resolveWith).then(onFulfilled, onRejected);

self.rpc = vi.fn().mockImplementation(() => self);
self.then = makeThen();

vi.mock("@/lib/supabase/server", () => ({ createClient: () => self }));

beforeEach(() => {
  vi.clearAllMocks();
  resolveWith = { data: [], error: null };
  self.then = makeThen();
});

describe("Discovery Queries - Integration", () => {
  describe("getPeopleWithSharedPast", () => {
    it("should return a list of people with shared affiliations", async () => {
      resolveWith = {
        data: [
          {
            profile_id: "user-2",
            display_name: "Bob",
            headline: "Engineer",
            avatar_url: "url1",
            shared_count: 2,
            shared_org_names: ["Org A", "Org B"],
            matching_skills: ["React", "TypeScript"],
            value_score: 12,
            last_active_at: "2026-01-01",
            presence_enabled: true,
          },
        ],
        error: null,
      };

      const result = await getPeopleWithSharedPast("user-1");

      expect(result).toHaveLength(1);
      expect(result[0].profile_id).toBe("user-2");
      expect(result[0].value_score).toBe(12);
      expect(result[0].matching_skills).toContain("React");
    });

    it("should return empty array when no shared affiliations exist", async () => {
      resolveWith = { data: [], error: null };

      const result = await getPeopleWithSharedPast("user-1");
      expect(result).toEqual([]);
    });

    it("should throw error when the RPC fails", async () => {
      resolveWith = { data: null, error: { message: "Database connection failed" } };

      await expect(getPeopleWithSharedPast("user-1")).rejects.toThrow("Database connection failed");
    });
  });
});

import { describe, it, expect } from "vitest";
import { CONNECTION_LIMIT, FOLLOWING_LIMIT } from "@/lib/constants";

// These tests guard against accidental changes to Kaenmai's deliberate network
// limits. The enforced numbers must stay in sync with the database triggers
// and the Terms/About copy. If you need to change a limit, update the DB
// migrations, the legal copy, AND this test.
describe("network limits", () => {
  it("CONNECTION_LIMIT is 150", () => {
    expect(CONNECTION_LIMIT).toBe(150);
  });
  it("FOLLOWING_LIMIT is 1000", () => {
    expect(FOLLOWING_LIMIT).toBe(1000);
  });
  it("FOLLOWING_LIMIT is greater than CONNECTION_LIMIT", () => {
    expect(FOLLOWING_LIMIT).toBeGreaterThan(CONNECTION_LIMIT);
  });
});

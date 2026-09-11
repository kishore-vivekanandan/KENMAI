/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { CONNECTION_LIMIT, FOLLOWING_LIMIT, AFFILIATION_TRUST } from "@/lib/constants";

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

// Guards the affiliation-trust threshold (docs/affiliation-trust-plan.md).
// N=1 for the alpha (single-root network); raise as the network grows. If this
// changes, the plan + the vouch server action must change with it.
describe("affiliation trust", () => {
  it("VOUCHES_FOR_T1 is 1 (alpha: single-root network)", () => {
    expect(AFFILIATION_TRUST.VOUCHES_FOR_T1).toBe(1);
  });
  it("is a positive integer", () => {
    expect(Number.isInteger(AFFILIATION_TRUST.VOUCHES_FOR_T1)).toBe(true);
    expect(AFFILIATION_TRUST.VOUCHES_FOR_T1).toBeGreaterThan(0);
  });
});
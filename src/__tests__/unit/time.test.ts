/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { timeAgo } from "@/lib/time";

function isoSecondsAgo(s: number): string {
  return new Date(Date.now() - s * 1000).toISOString();
}

describe("timeAgo", () => {
  describe("just now (< 60s)", () => {
    it("returns 'just now' for 0 seconds ago", () => {
      expect(timeAgo(isoSecondsAgo(0))).toBe("just now");
    });
    it("returns 'just now' for 30 seconds ago", () => {
      expect(timeAgo(isoSecondsAgo(30))).toBe("just now");
    });
    it("returns 'just now' for 59 seconds ago", () => {
      expect(timeAgo(isoSecondsAgo(59))).toBe("just now");
    });
  });

  describe("minutes (60s – 59m59s)", () => {
    it("returns '1m' for exactly 60 seconds ago", () => {
      expect(timeAgo(isoSecondsAgo(60))).toBe("1m");
    });
    it("returns '2m' for 2 minutes ago", () => {
      expect(timeAgo(isoSecondsAgo(2 * 60))).toBe("2m");
    });
    it("returns '59m' for 59 minutes ago", () => {
      expect(timeAgo(isoSecondsAgo(59 * 60))).toBe("59m");
    });
  });

  describe("hours (1h – 23h)", () => {
    it("returns '1h' for exactly 60 minutes ago", () => {
      expect(timeAgo(isoSecondsAgo(60 * 60))).toBe("1h");
    });
    it("returns '5h' for 5 hours ago", () => {
      expect(timeAgo(isoSecondsAgo(5 * 60 * 60))).toBe("5h");
    });
    it("returns '23h' for 23 hours ago", () => {
      expect(timeAgo(isoSecondsAgo(23 * 60 * 60))).toBe("23h");
    });
  });

  describe("days (1d – 6d)", () => {
    it("returns '1d' for exactly 24 hours ago", () => {
      expect(timeAgo(isoSecondsAgo(24 * 60 * 60))).toBe("1d");
    });
    it("returns '3d' for 3 days ago", () => {
      expect(timeAgo(isoSecondsAgo(3 * 24 * 60 * 60))).toBe("3d");
    });
    it("returns '6d' for 6 days ago", () => {
      expect(timeAgo(isoSecondsAgo(6 * 24 * 60 * 60))).toBe("6d");
    });
  });

  describe("weeks (1w – 4w)", () => {
    it("returns '1w' for exactly 7 days ago", () => {
      expect(timeAgo(isoSecondsAgo(7 * 24 * 60 * 60))).toBe("1w");
    });
    it("returns '3w' for 3 weeks ago", () => {
      expect(timeAgo(isoSecondsAgo(21 * 24 * 60 * 60))).toBe("3w");
    });
    it("returns '4w' for 28 days ago", () => {
      expect(timeAgo(isoSecondsAgo(28 * 24 * 60 * 60))).toBe("4w");
    });
  });

  describe("date fallback (≥ 5 weeks)", () => {
    it("returns a locale date string for 35+ days ago", () => {
      const result = timeAgo(isoSecondsAgo(35 * 24 * 60 * 60));
      // Should be a formatted date, not a relative string
      expect(result).not.toMatch(/^\d+[mhdw]$/);
      expect(result).not.toBe("just now");
      expect(result.length).toBeGreaterThan(3);
    });
  });

  describe("future dates (edge case)", () => {
    it("returns 'just now' for a timestamp 5 seconds in the future", () => {
      // max(0, ...) clamps negative diff to 0
      expect(timeAgo(isoSecondsAgo(-5))).toBe("just now");
    });
  });
});
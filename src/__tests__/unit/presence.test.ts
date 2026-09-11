/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import {
  resolvePresence,
  PRESENCE_ONLINE_MS,
  PRESENCE_AWAY_MS,
} from "@/lib/presence";

// Fixed "now" so every case is deterministic; targets are expressed as an ISO
// string a given number of ms before it.
const NOW = new Date("2026-09-03T12:00:00.000Z").getTime();
const msAgo = (ms: number) => new Date(NOW - ms).toISOString();

describe("resolvePresence", () => {
  describe("online (active < 2 min)", () => {
    it("returns 'online' when active just now", () => {
      expect(resolvePresence(true, true, msAgo(0), NOW)).toBe("online");
    });
    it("returns 'online' just under the 2-minute boundary", () => {
      expect(resolvePresence(true, true, msAgo(PRESENCE_ONLINE_MS - 1), NOW)).toBe("online");
    });
  });

  describe("away (2–15 min)", () => {
    it("returns 'away' exactly at the 2-minute boundary", () => {
      expect(resolvePresence(true, true, msAgo(PRESENCE_ONLINE_MS), NOW)).toBe("away");
    });
    it("returns 'away' just under the 15-minute boundary", () => {
      expect(resolvePresence(true, true, msAgo(PRESENCE_AWAY_MS - 1), NOW)).toBe("away");
    });
  });

  describe("offline (> 15 min or never active)", () => {
    it("returns 'offline' exactly at the 15-minute boundary", () => {
      expect(resolvePresence(true, true, msAgo(PRESENCE_AWAY_MS), NOW)).toBe("offline");
    });
    it("returns 'offline' when active long ago", () => {
      expect(resolvePresence(true, true, msAgo(60 * 60 * 1000), NOW)).toBe("offline");
    });
    it("returns 'offline' when the target never had a heartbeat", () => {
      expect(resolvePresence(true, true, null, NOW)).toBe("offline");
    });
  });

  describe("reciprocal privacy (null = no dot)", () => {
    it("returns null when the viewer disabled presence, even if target is online", () => {
      expect(resolvePresence(false, true, msAgo(0), NOW)).toBeNull();
    });
    it("returns null when the target disabled presence", () => {
      expect(resolvePresence(true, false, msAgo(0), NOW)).toBeNull();
    });
    it("returns null when both disabled presence", () => {
      expect(resolvePresence(false, false, msAgo(0), NOW)).toBeNull();
    });
  });

  it("defaults now to Date.now() when omitted", () => {
    expect(resolvePresence(true, true, new Date().toISOString())).toBe("online");
  });
});
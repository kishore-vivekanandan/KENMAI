/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { CATEGORY_OF, PREF_COLUMN, isTypeAllowed, mutedTypes } from "@/lib/notification-prefs";
import type { NotificationType } from "@/lib/types/notifications";

const ALL_TYPES: NotificationType[] = [
  "follow", "connection_request", "connection_accepted", "post_reaction",
  "post_comment", "direct_message", "post_mention", "kalam_match", "affiliation_joined",
];

describe("notification-prefs category map", () => {
  it("maps every notification type to a category", () => {
    for (const t of ALL_TYPES) {
      expect(CATEGORY_OF[t]).toBeDefined();
      expect(PREF_COLUMN[CATEGORY_OF[t]]).toBeDefined();
    }
  });

  it("groups the interaction types together", () => {
    for (const t of ["follow", "post_reaction", "post_comment", "post_mention", "direct_message", "connection_request", "connection_accepted"] as NotificationType[]) {
      expect(CATEGORY_OF[t]).toBe("interactions");
    }
    expect(CATEGORY_OF.kalam_match).toBe("kalam");
    expect(CATEGORY_OF.affiliation_joined).toBe("network");
  });
});

describe("isTypeAllowed", () => {
  it("allows everything when prefs are null (defaults)", () => {
    for (const t of ALL_TYPES) expect(isTypeAllowed(t, null)).toBe(true);
  });

  it("blocks a type whose category is off", () => {
    const prefs = { notify_interactions: false, notify_kalam: true, notify_network: true };
    expect(isTypeAllowed("post_mention", prefs)).toBe(false);
    expect(isTypeAllowed("direct_message", prefs)).toBe(false);
    expect(isTypeAllowed("kalam_match", prefs)).toBe(true);
    expect(isTypeAllowed("affiliation_joined", prefs)).toBe(true);
  });

  it("blocks kalam and network independently", () => {
    expect(isTypeAllowed("kalam_match", { notify_interactions: true, notify_kalam: false, notify_network: true })).toBe(false);
    expect(isTypeAllowed("affiliation_joined", { notify_interactions: true, notify_kalam: true, notify_network: false })).toBe(false);
  });
});

describe("mutedTypes", () => {
  it("returns [] when nothing is muted", () => {
    expect(mutedTypes(null)).toEqual([]);
    expect(mutedTypes({ notify_interactions: true, notify_kalam: true, notify_network: true })).toEqual([]);
  });

  it("lists all interaction types when interactions is off", () => {
    const muted = mutedTypes({ notify_interactions: false, notify_kalam: true, notify_network: true });
    expect(muted).toContain("post_mention");
    expect(muted).toContain("direct_message");
    expect(muted).not.toContain("kalam_match");
    expect(muted).not.toContain("affiliation_joined");
  });

  it("lists kalam_match when kalam is off", () => {
    expect(mutedTypes({ notify_interactions: true, notify_kalam: false, notify_network: true })).toEqual(["kalam_match"]);
  });
});
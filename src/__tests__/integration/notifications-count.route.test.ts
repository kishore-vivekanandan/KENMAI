/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/notifications/count/route";

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

// The route first reads notification prefs from `profiles` (.maybeSingle), then
// runs two count queries on `notifications` plus a presence heartbeat write on
// `profiles` (.update().eq()) in parallel. The mock returns prefs on the profiles
// read, a { count } thenable on the notifications calls, and records the heartbeat.
let prefsData: unknown = { notify_interactions: true, notify_kalam: true, notify_network: true };
let notifCount: number | null = 3;
let messagesCount: number | null = 1;
let notifCallIndex: number;
const heartbeatUpdate = vi.fn();

function makeNotifChain(count: number | null) {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  for (const m of ["from", "select", "eq", "is", "neq", "not"]) chain[m] = self;
  chain.then = (resolve: (v: unknown) => unknown) => Promise.resolve({ count }).then(resolve);
  return chain;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({
    from: (table: string) => {
      if (table === "profiles") {
        return {
          // Prefs read.
          select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: prefsData }) }) }),
          // Presence heartbeat write.
          update: (values: unknown) => ({
            eq: (col: string, val: string) => {
              heartbeatUpdate(values, col, val);
              return Promise.resolve({ error: null });
            },
          }),
        };
      }
      // notifications — alternate bell then messages count
      notifCallIndex++;
      return makeNotifChain(notifCallIndex === 1 ? notifCount : messagesCount);
    },
  }),
}));

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

beforeEach(() => {
  notifCallIndex = 0;
  prefsData = { notify_interactions: true, notify_kalam: true, notify_network: true };
  notifCount = 3;
  messagesCount = 1;
  vi.clearAllMocks();
});

describe("GET /api/notifications/count", () => {
  it("returns 401 with zeros when unauthenticated", async () => {
    setUnauthenticated();
    const res = await GET();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ unread: 0, messages: 0 });
  });

  it("returns counts from both parallel queries", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(typeof body.unread).toBe("number");
    expect(typeof body.messages).toBe("number");
  });

  it("coerces null count to 0", async () => {
    notifCount = null;
    messagesCount = null;
    const body = await (await GET()).json();
    expect(body.unread).toBe(0);
    expect(body.messages).toBe(0);
  });

  it("zeroes the messages badge when Direct interactions is muted", async () => {
    prefsData = { notify_interactions: false, notify_kalam: true, notify_network: true };
    const body = await (await GET()).json();
    // direct_message is in the interactions category → messages count forced to 0
    expect(body.messages).toBe(0);
  });

  it("writes a presence heartbeat for the authenticated user", async () => {
    await GET();
    expect(heartbeatUpdate).toHaveBeenCalledTimes(1);
    const [values, col, val] = heartbeatUpdate.mock.calls[0];
    expect(values).toHaveProperty("last_active_at");
    expect(typeof (values as { last_active_at: unknown }).last_active_at).toBe("string");
    expect(col).toBe("id");
    expect(val).toBe("user-1");
  });

  it("does not write a heartbeat when unauthenticated", async () => {
    setUnauthenticated();
    await GET();
    expect(heartbeatUpdate).not.toHaveBeenCalled();
  });
});
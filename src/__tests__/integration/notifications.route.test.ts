/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/notifications/route";

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

const mockLimit = vi.fn().mockResolvedValue({ data: [{ id: "n-1", type: "follow", actor: null }] });
const mockOrder = vi.fn().mockReturnValue({ limit: mockLimit });
const mockNeq = vi.fn().mockReturnValue({ order: mockOrder });
const mockEqNotif = vi.fn().mockReturnValue({ neq: mockNeq });
const mockSelectNotif = vi.fn().mockReturnValue({ eq: mockEqNotif });

// getViewerPresenceEnabled reads profiles: .select().eq().maybeSingle()
const mockMaybeSingle = vi.fn().mockResolvedValue({ data: { presence_enabled: true } });
const mockEqProfiles = vi.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
const mockSelectProfiles = vi.fn().mockReturnValue({ eq: mockEqProfiles });

const mockFrom = vi.fn((table: string) =>
  table === "profiles"
    ? { select: mockSelectProfiles }
    : { select: mockSelectNotif },
);

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({ from: mockFrom }),
}));

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

beforeEach(() => {
  vi.clearAllMocks();
  mockLimit.mockResolvedValue({ data: [{ id: "n-1", type: "follow", actor: null }] });
  mockOrder.mockReturnValue({ limit: mockLimit });
  mockNeq.mockReturnValue({ order: mockOrder });
  mockEqNotif.mockReturnValue({ neq: mockNeq });
  mockSelectNotif.mockReturnValue({ eq: mockEqNotif });
  mockMaybeSingle.mockResolvedValue({ data: { presence_enabled: true } });
  mockEqProfiles.mockReturnValue({ maybeSingle: mockMaybeSingle });
  mockSelectProfiles.mockReturnValue({ eq: mockEqProfiles });
  mockFrom.mockImplementation((table: string) =>
    table === "profiles" ? { select: mockSelectProfiles } : { select: mockSelectNotif },
  );
});

describe("GET /api/notifications", () => {
  it("returns 401 with empty array when unauthenticated", async () => {
    setUnauthenticated();
    const res = await GET();
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body).toEqual([]);
  });

  it("returns notification list for authenticated user", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
    expect(body[0].id).toBe("n-1");
  });

  it("returns empty array when data is null", async () => {
    mockLimit.mockResolvedValueOnce({ data: null });
    const res = await GET();
    const body = await res.json();
    expect(body).toEqual([]);
  });

  it("excludes direct_message notifications (neq called with correct type)", async () => {
    await GET();
    expect(mockNeq).toHaveBeenCalledWith("type", "direct_message");
  });

  it("attaches actor_presence to each notification", async () => {
    mockLimit.mockResolvedValueOnce({
      data: [{ id: "n-1", type: "follow", actor: { display_name: "A", avatar_url: null, last_active_at: new Date().toISOString(), presence_enabled: true } }],
    });
    const body = await (await GET()).json();
    expect(body[0]).toHaveProperty("actor_presence", "online");
  });

  it("suppresses presence (null) when the viewer disabled it", async () => {
    mockMaybeSingle.mockResolvedValueOnce({ data: { presence_enabled: false } });
    mockLimit.mockResolvedValueOnce({
      data: [{ id: "n-1", type: "follow", actor: { display_name: "A", avatar_url: null, last_active_at: new Date().toISOString(), presence_enabled: true } }],
    });
    const body = await (await GET()).json();
    expect(body[0].actor_presence).toBeNull();
  });

  it("routes a content_removed notification to the appeal form (not the feed)", async () => {
    mockLimit.mockResolvedValueOnce({
      data: [{ id: "n-2", type: "content_removed", entity_type: "post", entity_id: "post-7", actor: null }],
    });
    const body = await (await GET()).json();
    expect(body[0].href).toBe("/auth/appeal-request?type=post&id=post-7");
  });

  it("routes an account_suspended notification to the appeal form as type=account", async () => {
    mockLimit.mockResolvedValueOnce({
      data: [{ id: "n-3", type: "account_suspended", entity_type: "user", entity_id: "user-9", actor: null }],
    });
    const body = await (await GET()).json();
    expect(body[0].href).toBe("/auth/appeal-request?type=account&id=user-9");
  });
});
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/notifications/route";

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

const mockLimit = vi.fn().mockResolvedValue({ data: [{ id: "n-1", type: "follow" }] });
const mockOrder = vi.fn().mockReturnValue({ limit: mockLimit });
const mockNeq = vi.fn().mockReturnValue({ order: mockOrder });
const mockEq = vi.fn().mockReturnValue({ neq: mockNeq });
const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
const mockFrom = vi.fn().mockReturnValue({ select: mockSelect });

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({ from: mockFrom }),
}));

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

beforeEach(() => {
  vi.clearAllMocks();
  mockLimit.mockResolvedValue({ data: [{ id: "n-1", type: "follow" }] });
  mockOrder.mockReturnValue({ limit: mockLimit });
  mockNeq.mockReturnValue({ order: mockOrder });
  mockEq.mockReturnValue({ neq: mockNeq });
  mockSelect.mockReturnValue({ eq: mockEq });
  mockFrom.mockReturnValue({ select: mockSelect });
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
});

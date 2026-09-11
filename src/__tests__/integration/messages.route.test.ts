/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/messages/route";

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

function makeRequest(params: Record<string, string>): NextRequest {
  const url = new URL("http://localhost/api/messages");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return new NextRequest(url.toString());
}

// Supabase mock — supports the conversation participation check + messages query
const mockMessageData = [{ id: "m-1", body: "hello", sender_id: "user-1" }];

let convSingleResult: { data: { id: string } | null };
let messagesResult: { data: typeof mockMessageData | null; error: null | { message: string } };

const mockGt = vi.fn();
const mockOrder = vi.fn();
const mockEqMessages = vi.fn();
const mockSelectMessages = vi.fn();

const mockSingle = vi.fn();
const mockOrConv = vi.fn();
const mockEqConv = vi.fn();
const mockSelectConv = vi.fn();

const mockFrom = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({ from: mockFrom }),
}));

beforeEach(() => {
  vi.clearAllMocks();

  convSingleResult = { data: { id: "conv-1" } };
  messagesResult = { data: mockMessageData, error: null };

  mockSingle.mockImplementation(() => convSingleResult);
  mockOrConv.mockReturnValue({ single: mockSingle });
  mockEqConv.mockReturnValue({ or: mockOrConv });
  mockSelectConv.mockReturnValue({ eq: mockEqConv });

  mockGt.mockResolvedValue(messagesResult);
  mockOrder.mockReturnValue({ gt: mockGt, ...messagesResult }); // allow direct resolve too
  mockEqMessages.mockReturnValue({ order: mockOrder });
  mockSelectMessages.mockReturnValue({ eq: mockEqMessages });

  let callCount = 0;
  mockFrom.mockImplementation((table: string) => {
    callCount++;
    if (table === "conversations") return { select: mockSelectConv };
    return { select: mockSelectMessages };
  });
});

describe("GET /api/messages", () => {
  it("returns 401 when unauthenticated", async () => {
    setUnauthenticated();
    const res = await GET(makeRequest({ conversation_id: "conv-1" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when conversation_id is missing", async () => {
    const res = await GET(makeRequest({}));
    expect(res.status).toBe(400);
  });

  it("returns 403 when user is not a participant", async () => {
    convSingleResult = { data: null };
    const res = await GET(makeRequest({ conversation_id: "conv-1" }));
    expect(res.status).toBe(403);
  });

  it("returns 200 with messages for valid participant", async () => {
    mockOrder.mockResolvedValue(messagesResult);
    const res = await GET(makeRequest({ conversation_id: "conv-1" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body)).toBe(true);
  });

  it("returns empty array when data is null", async () => {
    messagesResult = { data: null, error: null };
    mockOrder.mockResolvedValue(messagesResult);
    const res = await GET(makeRequest({ conversation_id: "conv-1" }));
    const body = await res.json();
    expect(body).toEqual([]);
  });

  it("returns 500 on DB error fetching messages", async () => {
    messagesResult = { data: null, error: { message: "query failed" } };
    mockOrder.mockResolvedValue(messagesResult);
    const res = await GET(makeRequest({ conversation_id: "conv-1" }));
    expect(res.status).toBe(500);
  });
});
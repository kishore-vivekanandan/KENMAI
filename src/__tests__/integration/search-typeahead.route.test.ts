/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/search/typeahead/route";

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

const mockSearchPeople = vi.fn().mockResolvedValue([]);
const mockSearchPosts = vi.fn().mockResolvedValue([]);
const mockSearchOrgs = vi.fn().mockResolvedValue([]);
const mockSearchVattams = vi.fn().mockResolvedValue([]);

vi.mock("@/features/search/queries", () => ({
  searchPeople: (...args: unknown[]) => mockSearchPeople(...args),
  searchPosts: (...args: unknown[]) => mockSearchPosts(...args),
  searchOrgs: (...args: unknown[]) => mockSearchOrgs(...args),
  searchVattams: (...args: unknown[]) => mockSearchVattams(...args),
}));

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

function makeRequest(q: string): NextRequest {
  const url = new URL("http://localhost/api/search/typeahead");
  if (q !== undefined) url.searchParams.set("q", q);
  return new NextRequest(url.toString());
}

beforeEach(() => {
  vi.clearAllMocks();
  mockSearchPeople.mockResolvedValue([]);
  mockSearchPosts.mockResolvedValue([]);
  mockSearchOrgs.mockResolvedValue([]);
  mockSearchVattams.mockResolvedValue([]);
});

describe("GET /api/search/typeahead", () => {
  it("returns 401 with empty results when unauthenticated", async () => {
    setUnauthenticated();
    const res = await GET(makeRequest("test"));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body).toEqual({ people: [], posts: [], orgs: [], vattams: [] });
  });

  it("returns empty results for query shorter than 2 chars", async () => {
    const res = await GET(makeRequest("a"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ people: [], posts: [], orgs: [], vattams: [] });
    expect(mockSearchPeople).not.toHaveBeenCalled();
  });

  it("returns empty results for whitespace-only query", async () => {
    const res = await GET(makeRequest("  "));
    const body = await res.json();
    expect(body).toEqual({ people: [], posts: [], orgs: [], vattams: [] });
  });

  it("calls all four search functions for a valid query", async () => {
    const res = await GET(makeRequest("react"));
    expect(res.status).toBe(200);
    expect(mockSearchPeople).toHaveBeenCalledWith("user-1", "react");
    expect(mockSearchPosts).toHaveBeenCalledWith("user-1", "react");
    expect(mockSearchOrgs).toHaveBeenCalledWith("user-1", "react");
    expect(mockSearchVattams).toHaveBeenCalledWith("react");
  });

  it("slices each result set to 2", async () => {
    mockSearchPeople.mockResolvedValue([{ id: "p1" }, { id: "p2" }, { id: "p3" }]);
    mockSearchPosts.mockResolvedValue([{ id: "po1" }, { id: "po2" }, { id: "po3" }]);
    mockSearchOrgs.mockResolvedValue([{ id: "o1" }, { id: "o2" }, { id: "o3" }]);
    mockSearchVattams.mockResolvedValue([{ id: "v1" }, { id: "v2" }, { id: "v3" }]);
    const res = await GET(makeRequest("react"));
    const body = await res.json();
    expect(body.people).toHaveLength(2);
    expect(body.posts).toHaveLength(2);
    expect(body.orgs).toHaveLength(2);
    expect(body.vattams).toHaveLength(2);
  });

  it("returns shaped result object", async () => {
    const res = await GET(makeRequest("react"));
    const body = await res.json();
    expect(body).toHaveProperty("people");
    expect(body).toHaveProperty("posts");
    expect(body).toHaveProperty("orgs");
    expect(body).toHaveProperty("vattams");
  });
});
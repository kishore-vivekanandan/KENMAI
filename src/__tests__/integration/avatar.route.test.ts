/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/profile/avatar/route";

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "user-1" } }),
}));

import { auth } from "@/auth";

function setUnauthenticated() {
  vi.mocked(auth).mockResolvedValueOnce(null);
}

// jsdom's FormData does not preserve File objects reliably across the Node/Web
// boundary, so we build a real NextRequest and then stub its formData() method
// to return a FormData containing the correct File mock.
function makeRequest(file?: File): NextRequest {
  const req = new NextRequest("http://localhost/api/profile/avatar", {
    method: "POST",
    body: "stub",
  });
  const fd = new FormData();
  if (file) fd.append("file", file);
  req.formData = vi.fn().mockResolvedValue(fd);
  return req;
}

function makeFile(type: string, sizeBytes = 100): File {
  const content = new Uint8Array(sizeBytes);
  return new File([content], `photo.${type.split("/")[1]}`, { type });
}

const mockGetPublicUrl = vi.fn().mockReturnValue({
  data: { publicUrl: "https://cdn.example.com/avatars/user-1" },
});
const mockStorageUpload = vi.fn().mockResolvedValue({ error: null });
const mockUpdateEq = vi.fn().mockResolvedValue({ error: null });
const mockUpdate = vi.fn().mockReturnValue({ eq: mockUpdateEq });
const mockFrom = vi.fn().mockReturnValue({ update: mockUpdate });

const mockStorageBucket = {
  upload: mockStorageUpload,
  getPublicUrl: mockGetPublicUrl,
};
const mockStorage = {
  from: vi.fn().mockReturnValue(mockStorageBucket),
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({
    from: mockFrom,
    storage: mockStorage,
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockStorageUpload.mockResolvedValue({ error: null });
  mockUpdateEq.mockResolvedValue({ error: null });
  mockUpdate.mockReturnValue({ eq: mockUpdateEq });
  mockFrom.mockReturnValue({ update: mockUpdate });
  mockStorage.from.mockReturnValue(mockStorageBucket);
  mockGetPublicUrl.mockReturnValue({
    data: { publicUrl: "https://cdn.example.com/avatars/user-1" },
  });
});

describe("POST /api/profile/avatar", () => {
  it("returns 401 when unauthenticated", async () => {
    setUnauthenticated();
    const res = await POST(makeRequest(makeFile("image/jpeg")));
    expect(res.status).toBe(401);
  });

  it("returns 400 when no file provided", async () => {
    const res = await POST(makeRequest());
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("No file provided");
  });

  it("returns 400 for disallowed file type", async () => {
    const res = await POST(makeRequest(makeFile("application/pdf")));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("JPEG");
  });

  it("returns 400 for file over 5 MB", async () => {
    const bigFile = makeFile("image/jpeg", 6 * 1024 * 1024);
    const res = await POST(makeRequest(bigFile));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("5 MB");
  });

  it("accepts JPEG and returns avatar URL on success", async () => {
    const res = await POST(makeRequest(makeFile("image/jpeg")));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.url).toContain("cdn.example.com");
  });

  it("accepts PNG, WebP, and GIF", async () => {
    for (const type of ["image/png", "image/webp", "image/gif"]) {
      mockStorageUpload.mockResolvedValueOnce({ error: null });
      mockUpdateEq.mockResolvedValueOnce({ error: null });
      const res = await POST(makeRequest(makeFile(type)));
      expect(res.status).toBe(200);
    }
  });

  it("returns 500 when storage upload fails", async () => {
    mockStorageUpload.mockResolvedValueOnce({ error: { message: "bucket full" } });
    const res = await POST(makeRequest(makeFile("image/jpeg")));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("bucket full");
  });

  it("returns 500 when profile update fails", async () => {
    mockUpdateEq.mockResolvedValueOnce({ error: { message: "update failed" } });
    const res = await POST(makeRequest(makeFile("image/jpeg")));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("update failed");
  });

  it("uploads to the avatars bucket with the user's id as path", async () => {
    await POST(makeRequest(makeFile("image/jpeg")));
    expect(mockStorage.from).toHaveBeenCalledWith("avatars");
    expect(mockStorageUpload).toHaveBeenCalledWith(
      "user-1",
      expect.any(Buffer),
      expect.objectContaining({ upsert: true })
    );
  });
});
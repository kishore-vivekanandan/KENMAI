/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PostMenu } from "@/features/posts/post-menu";

const mockDeletePost = vi.fn();
vi.mock("@/features/posts/actions", () => ({
  deletePost: (...args: unknown[]) => mockDeletePost(...args),
  updatePost: vi.fn(),
  createPost: vi.fn(),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
  react: vi.fn(),
}));

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

// PostMenu embeds a TipTap editor for its edit mode. The delete path never
// touches it, so stub the editor to keep this render deterministic in jsdom —
// matching the repo convention of not render-testing live TipTap.
vi.mock("@tiptap/react", () => ({
  useEditor: () => null,
  EditorContent: () => null,
}));

// PostMenu imports ReportModal → reports/actions → @/auth (next-auth), which
// fails to resolve next/server in jsdom. Stub the report action module.
vi.mock("@/features/reports/actions", () => ({
  submitReport: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockDeletePost.mockResolvedValue({ error: null });
});

describe("PostMenu delete", () => {
  it("routes to /feed after a successful delete", async () => {
    const user = userEvent.setup();
    render(<PostMenu postId="post-42" currentBody="<p>hi</p>" isMine />);

    await user.click(screen.getByRole("button", { name: /post options/i }));
    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(mockDeletePost).toHaveBeenCalledWith("post-42");
    expect(mockPush).toHaveBeenCalledWith("/feed");
  });

  it("shows an error and does not navigate when delete fails", async () => {
    mockDeletePost.mockResolvedValueOnce({ error: "Not authorised" });
    const user = userEvent.setup();
    render(<PostMenu postId="post-1" currentBody="<p>hi</p>" isMine />);

    await user.click(screen.getByRole("button", { name: /post options/i }));
    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Not authorised");
    expect(mockPush).not.toHaveBeenCalled();
  });
});
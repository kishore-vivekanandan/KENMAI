import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeletePostButton } from "@/features/posts/delete-post-button";

const mockDeletePost = vi.fn();
vi.mock("@/features/posts/actions", () => ({
  deletePost: (...args: unknown[]) => mockDeletePost(...args),
  // other actions unused here
  createPost: vi.fn(),
  updatePost: vi.fn(),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
  react: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockDeletePost.mockResolvedValue({ error: null });
});

describe("DeletePostButton", () => {
  it("renders a Delete button", () => {
    render(<DeletePostButton postId="post-1" />);
    expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument();
  });

  it("calls deletePost with the postId when clicked", async () => {
    const user = userEvent.setup();
    render(<DeletePostButton postId="post-42" />);
    await user.click(screen.getByRole("button", { name: /delete/i }));
    expect(mockDeletePost).toHaveBeenCalledWith("post-42");
  });

  it("shows error message when deletePost returns an error", async () => {
    mockDeletePost.mockResolvedValueOnce({ error: "Not authorised" });
    const user = userEvent.setup();
    render(<DeletePostButton postId="post-1" />);
    await user.click(screen.getByRole("button", { name: /delete/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Not authorised");
  });

  it("shows no error initially", () => {
    render(<DeletePostButton postId="post-1" />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

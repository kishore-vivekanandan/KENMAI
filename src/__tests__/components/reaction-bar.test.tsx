/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactionBar } from "@/features/posts/reaction-bar";

const mockReact = vi.fn();
vi.mock("@/features/posts/actions", () => ({
  react: (...args: unknown[]) => mockReact(...args),
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePost: vi.fn(),
  addComment: vi.fn(),
  deleteComment: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockReact.mockResolvedValue({ error: null });
});

describe("ReactionBar", () => {
  it("renders all four reaction buttons", () => {
    render(<ReactionBar postId="p-1" reactionCount={0} myReaction={null} />);
    expect(screen.getByTitle("Like")).toBeInTheDocument();
    expect(screen.getByTitle("Celebrate")).toBeInTheDocument();
    expect(screen.getByTitle("Insightful")).toBeInTheDocument();
    expect(screen.getByTitle("Support")).toBeInTheDocument();
  });

  it("shows reaction count when > 0", () => {
    render(<ReactionBar postId="p-1" reactionCount={7} myReaction={null} />);
    expect(screen.getByText("7")).toBeInTheDocument();
  });

  it("hides reaction count when 0", () => {
    render(<ReactionBar postId="p-1" reactionCount={0} myReaction={null} />);
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("marks active reaction with aria-pressed=true", () => {
    render(<ReactionBar postId="p-1" reactionCount={1} myReaction="like" />);
    const likeBtn = screen.getByTitle("Like");
    expect(likeBtn).toHaveAttribute("aria-pressed", "true");
  });

  it("marks inactive reactions with aria-pressed=false", () => {
    render(<ReactionBar postId="p-1" reactionCount={1} myReaction="like" />);
    expect(screen.getByTitle("Celebrate")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTitle("Insightful")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTitle("Support")).toHaveAttribute("aria-pressed", "false");
  });

  it("calls react with postId and kind when a button is clicked", async () => {
    const user = userEvent.setup();
    render(<ReactionBar postId="post-99" reactionCount={0} myReaction={null} />);
    await user.click(screen.getByTitle("Celebrate"));
    expect(mockReact).toHaveBeenCalledWith("post-99", "celebrate");
  });

  it("shows error alert when react returns an error", async () => {
    mockReact.mockResolvedValueOnce({ error: "Something went wrong" });
    const user = userEvent.setup();
    render(<ReactionBar postId="p-1" reactionCount={0} myReaction={null} />);
    await user.click(screen.getByTitle("Like"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
  });

  it("shows no error alert initially", () => {
    render(<ReactionBar postId="p-1" reactionCount={0} myReaction={null} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
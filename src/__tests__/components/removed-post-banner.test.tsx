import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RemovedPostBanner } from "@/features/posts/removed-post-banner";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

describe("RemovedPostBanner", () => {
  it("links to the appeal form with the post pre-selected", () => {
    render(<RemovedPostBanner postId="post-7" reason="spam" />);
    expect(screen.getByRole("link", { name: /appeal this decision/i })).toHaveAttribute(
      "href",
      "/auth/appeal-request?type=post&id=post-7",
    );
  });

  it("shows the removal reason when provided", () => {
    render(<RemovedPostBanner postId="post-7" reason="off-topic" />);
    expect(screen.getByText(/reason: off-topic/i)).toBeInTheDocument();
  });

  it("omits the reason line when no reason is given", () => {
    render(<RemovedPostBanner postId="post-7" reason={null} />);
    expect(screen.getByText(/removed by moderators/i)).toBeInTheDocument();
    expect(screen.queryByText(/^reason:/i)).not.toBeInTheDocument();
  });
});

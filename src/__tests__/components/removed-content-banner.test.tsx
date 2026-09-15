import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RemovedContentBanner } from "@/features/posts/removed-content-banner";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

describe("RemovedContentBanner", () => {
  it("links to the appeal form with a post pre-selected", () => {
    render(<RemovedContentBanner targetType="post" targetId="post-7" reason="spam" />);
    expect(screen.getByRole("link", { name: /appeal this decision/i })).toHaveAttribute(
      "href",
      "/auth/appeal-request?type=post&id=post-7",
    );
  });

  it("links to the appeal form with a comment pre-selected", () => {
    render(<RemovedContentBanner targetType="comment" targetId="c-9" reason="spam" />);
    expect(screen.getByRole("link", { name: /appeal this decision/i })).toHaveAttribute(
      "href",
      "/auth/appeal-request?type=comment&id=c-9",
    );
  });

  it("shows the removal reason when provided", () => {
    render(<RemovedContentBanner targetType="post" targetId="post-7" reason="off-topic" />);
    expect(screen.getByText(/reason: off-topic/i)).toBeInTheDocument();
  });

  it("omits the reason line when no reason is given", () => {
    render(<RemovedContentBanner targetType="comment" targetId="c-9" reason={null} />);
    expect(screen.getByText(/removed by moderators/i)).toBeInTheDocument();
    expect(screen.queryByText(/^reason:/i)).not.toBeInTheDocument();
  });
});

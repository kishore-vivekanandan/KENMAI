/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { VerifiedBadge } from "@/features/affiliations/verified-badge";

describe("VerifiedBadge", () => {
  it("renders nothing when not verified", () => {
    const { container } = render(<VerifiedBadge verified={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a labelled mark when verified", () => {
    render(<VerifiedBadge verified />);
    const mark = screen.getByRole("img", { name: "Verified" });
    expect(mark).toBeInTheDocument();
    expect(mark.tagName.toLowerCase()).toBe("svg");
  });

  it("defaults to 14px and honors a size override", () => {
    const { rerender } = render(<VerifiedBadge verified />);
    expect(screen.getByRole("img")).toHaveAttribute("width", "14");
    rerender(<VerifiedBadge verified size={20} />);
    expect(screen.getByRole("img")).toHaveAttribute("width", "20");
  });
});
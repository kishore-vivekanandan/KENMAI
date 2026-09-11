/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PresenceDot } from "@/features/profiles/presence-dot";

describe("PresenceDot", () => {
  it("renders a green dot labelled Online for the online state", () => {
    render(<PresenceDot state="online" />);

    const dot = screen.getByLabelText("Online");
    expect(dot).toHaveClass("k-presence-dot", "k-presence-online");
  });

  it("renders an amber dot labelled Away for the away state", () => {
    render(<PresenceDot state="away" />);

    const dot = screen.getByLabelText("Away");
    expect(dot).toHaveClass("k-presence-dot", "k-presence-away");
  });

  it("renders nothing for the offline state", () => {
    const { container } = render(<PresenceDot state="offline" />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when suppressed (null)", () => {
    const { container } = render(<PresenceDot state={null} />);

    expect(container).toBeEmptyDOMElement();
  });
});
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { VattamDisclaimer } from "@/features/vattam/vattam-disclaimer";

describe("VattamDisclaimer", () => {
  it("renders the disclaimer text as a note when one is set", () => {
    render(<VattamDisclaimer disclaimer="Not financial advice." />);

    const note = screen.getByRole("note");
    expect(note).toHaveTextContent("Not financial advice.");
  });

  it("renders nothing when the disclaimer is null", () => {
    const { container } = render(<VattamDisclaimer disclaimer={null} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when the disclaimer is an empty string", () => {
    const { container } = render(<VattamDisclaimer disclaimer="" />);

    expect(container).toBeEmptyDOMElement();
  });
});
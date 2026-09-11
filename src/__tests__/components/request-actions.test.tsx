/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RequestActions } from "@/features/connections/request-actions";
import type { VouchableAffiliation } from "@/lib/types/affiliations";

const mockRespondToRequest = vi.fn();
const mockVouch = vi.fn();

vi.mock("@/features/connections/actions", () => ({
  respondToRequest: (...args: unknown[]) => mockRespondToRequest(...args),
}));
vi.mock("@/features/affiliations/vouch-actions", () => ({
  vouchForAffiliation: (...args: unknown[]) => mockVouch(...args),
}));

const sap: VouchableAffiliation = {
  affiliation_id: "aff-sap",
  organization_id: "org-sap",
  organization_name: "SAP",
  verification_tier: "T0",
  already_vouched: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  mockRespondToRequest.mockResolvedValue({ error: null });
  mockVouch.mockResolvedValue({ error: null });
});

describe("RequestActions vouch-on-connect", () => {
  it("shows no vouch checkbox when there are no shared affiliations", () => {
    render(<RequestActions requestId="req-1" vouchable={[]} />);
    expect(screen.queryByText(/I can confirm/)).not.toBeInTheDocument();
  });

  it("offers a pre-unchecked confirm checkbox per shared affiliation", () => {
    render(<RequestActions requestId="req-1" vouchable={[sap]} />);
    const box = screen.getByRole("checkbox");
    expect(box).not.toBeChecked();
    expect(screen.getByText(/I can confirm we were both at SAP/)).toBeInTheDocument();
  });

  it("does not offer a checkbox for an already-vouched affiliation", () => {
    render(<RequestActions requestId="req-1" vouchable={[{ ...sap, already_vouched: true }]} />);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("accepting without ticking does not vouch", async () => {
    render(<RequestActions requestId="req-1" vouchable={[sap]} />);
    await userEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(mockRespondToRequest).toHaveBeenCalledWith("req-1", "accepted");
    expect(mockVouch).not.toHaveBeenCalled();
  });

  it("accepting with the box ticked vouches for that affiliation", async () => {
    render(<RequestActions requestId="req-1" vouchable={[sap]} />);
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(mockRespondToRequest).toHaveBeenCalledWith("req-1", "accepted");
    expect(mockVouch).toHaveBeenCalledWith("aff-sap");
  });

  it("declining never vouches, even with the box ticked", async () => {
    render(<RequestActions requestId="req-1" vouchable={[sap]} />);
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(mockRespondToRequest).toHaveBeenCalledWith("req-1", "declined");
    expect(mockVouch).not.toHaveBeenCalled();
  });

  it("does not vouch when the accept itself fails", async () => {
    mockRespondToRequest.mockResolvedValueOnce({ error: "limit reached" });
    render(<RequestActions requestId="req-1" vouchable={[sap]} />);
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(mockVouch).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent("limit reached");
  });
});
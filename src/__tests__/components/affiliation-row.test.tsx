/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AffiliationRow } from "@/features/affiliations/affiliation-row";
import { TrustBadge } from "@/features/affiliations/trust-badge";

const mockVouch = vi.fn();
vi.mock("@/features/affiliations/vouch-actions", () => ({
  vouchForAffiliation: (...args: unknown[]) => mockVouch(...args),
}));

const base = {
  affiliationId: "aff-1",
  orgName: "SAP",
  orgKind: "company",
  role: "Engineer",
  startedOn: "2016-01-01",
  endedOn: "2020-01-01",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockVouch.mockResolvedValue({ error: null });
});

describe("TrustBadge", () => {
  it("shows neutral 'Self-reported' for T0 (no scare word)", () => {
    render(<TrustBadge tier="T0" vouchCount={0} />);
    expect(screen.getByText("Self-reported")).toBeInTheDocument();
    expect(screen.queryByText(/unverified/i)).not.toBeInTheDocument();
  });

  it("shows '✓ Confirmed by N people' for T1 with a count", () => {
    render(<TrustBadge tier="T1" vouchCount={3} />);
    expect(screen.getByText(/✓ Confirmed by 3 people/)).toBeInTheDocument();
  });

  it("uses the singular 'person' for one vouch", () => {
    render(<TrustBadge tier="T1" vouchCount={1} />);
    expect(screen.getByText(/1 person/)).toBeInTheDocument();
  });

  it("shows a bare '✓ Confirmed' for T1 with no count (own profile)", () => {
    render(<TrustBadge tier="T1" vouchCount={0} />);
    expect(screen.getByText("✓ Confirmed")).toBeInTheDocument();
  });
});

describe("AffiliationRow confirm affordance", () => {
  it("shows no Confirm button when the viewer doesn't share the org", () => {
    render(<AffiliationRow {...base} tier="T0" vouchCount={0} canVouch={false} alreadyVouched={false} />);
    expect(screen.queryByRole("button", { name: /Confirm/ })).not.toBeInTheDocument();
  });

  it("shows Confirm when the viewer shares the org and hasn't vouched", () => {
    render(<AffiliationRow {...base} tier="T0" vouchCount={0} canVouch alreadyVouched={false} />);
    expect(screen.getByRole("button", { name: /You were there too\? Confirm/ })).toBeInTheDocument();
  });

  it("shows '✓ Confirmed' (not the button) when already vouched", () => {
    render(<AffiliationRow {...base} tier="T0" vouchCount={0} canVouch alreadyVouched />);
    expect(screen.queryByRole("button", { name: /Confirm/ })).not.toBeInTheDocument();
    expect(screen.getByText("✓ Confirmed")).toBeInTheDocument();
  });

  it("vouches on click and flips to confirmed", async () => {
    render(<AffiliationRow {...base} tier="T0" vouchCount={0} canVouch alreadyVouched={false} />);
    await userEvent.click(screen.getByRole("button", { name: /Confirm/ }));
    expect(mockVouch).toHaveBeenCalledWith("aff-1");
    expect(await screen.findByText("✓ Confirmed")).toBeInTheDocument();
  });

  it("surfaces an error and stays confirmable on failure", async () => {
    mockVouch.mockResolvedValueOnce({ error: "You can only confirm an organization you share." });
    render(<AffiliationRow {...base} tier="T0" vouchCount={0} canVouch alreadyVouched={false} />);
    await userEvent.click(screen.getByRole("button", { name: /Confirm/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("only confirm an organization you share");
  });
});
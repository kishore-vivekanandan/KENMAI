/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { AffiliationsSection } from "@/features/affiliations/affiliations-section";
import type { AffiliationWithOrganization } from "@/lib/types/affiliations";

vi.mock("@/features/affiliations/actions", () => ({
  addAffiliation: vi.fn().mockResolvedValue({ error: null }),
  removeAffiliation: vi.fn().mockResolvedValue({ error: null }),
}));

// fetch is used by AddAffiliation's autocomplete debounce
global.fetch = vi.fn().mockResolvedValue({ json: async () => ({ organizations: [] }) }) as unknown as typeof fetch;

beforeEach(() => {
  vi.clearAllMocks();
});

const makeAffiliation = (id: string, name: string): AffiliationWithOrganization => ({
  id,
  profile_id: "user-1",
  organization_id: `org-${id}`,
  role: "Engineer",
  started_on: "2020-01-01",
  ended_on: null,
  created_at: "2020-01-01T00:00:00Z",
  verification_tier: "T0",
  organizations: { id: `org-${id}`, name, kind: "company" },
});

describe("AffiliationsSection", () => {
  it("shows empty state when no affiliations", () => {
    render(<AffiliationsSection affiliations={[]} />);
    expect(screen.getByText(/no affiliations yet/i)).toBeInTheDocument();
  });

  it("renders existing affiliations", () => {
    render(
      <AffiliationsSection affiliations={[makeAffiliation("1", "SAP"), makeAffiliation("2", "Acme")]} />
    );
    expect(screen.getByText("SAP")).toBeInTheDocument();
    expect(screen.getByText("Acme")).toBeInTheDocument();
  });

  it("renders the add form in the same section", () => {
    render(<AffiliationsSection affiliations={[]} />);
    expect(screen.getByRole("button", { name: /add affiliation/i })).toBeInTheDocument();
  });

  it("renders add form alongside existing affiliations", () => {
    render(
      <AffiliationsSection affiliations={[makeAffiliation("1", "SAP")]} />
    );
    expect(screen.getByText("SAP")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add affiliation/i })).toBeInTheDocument();
  });

  it("renders remove buttons for each affiliation", () => {
    render(
      <AffiliationsSection affiliations={[makeAffiliation("1", "SAP"), makeAffiliation("2", "Acme")]} />
    );
    expect(screen.getAllByRole("button", { name: /remove/i })).toHaveLength(2);
  });
});
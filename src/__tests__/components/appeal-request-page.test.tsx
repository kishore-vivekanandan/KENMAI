/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import AppealRequestPage from "@/app/auth/appeal-request/page";

// The page renders a form bound to submitAppealRequest via useActionState. We
// only exercise its pre-fill rendering here, so a no-op action is enough.
vi.mock("@/app/auth/actions", () => ({
  submitAppealRequest: vi.fn().mockResolvedValue({ success: "ok" }),
}));

describe("AppealRequestPage — query pre-fill", () => {
  it("pre-selects the appeal type and fills the target id from the query", () => {
    render(<AppealRequestPage searchParams={{ type: "post", id: "post-123" }} />);

    const typeSelect = screen.getByRole("combobox") as HTMLSelectElement;
    expect(typeSelect.value).toBe("post");
    expect((screen.getByPlaceholderText(/post or profile id/i) as HTMLInputElement).value).toBe("post-123");
  });

  it("defaults the type to Account Suspension when no type is given", () => {
    render(<AppealRequestPage searchParams={{}} />);

    const typeSelect = screen.getByRole("combobox") as HTMLSelectElement;
    expect(typeSelect.value).toBe("account");
    expect((screen.getByPlaceholderText(/post or profile id/i) as HTMLInputElement).value).toBe("");
  });

  it("ignores an unrecognized type and falls back to the default", () => {
    render(<AppealRequestPage searchParams={{ type: "bogus", id: "x" }} />);

    const typeSelect = screen.getByRole("combobox") as HTMLSelectElement;
    expect(typeSelect.value).toBe("account");
  });
});

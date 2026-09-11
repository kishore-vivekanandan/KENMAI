/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { JoinVattamForm } from "@/features/vattam/join-vattam-form";

// useActionState is used — mock the action; the form renders synchronously
vi.mock("@/features/vattam/actions", () => ({
  joinVattam: vi.fn().mockResolvedValue({ error: null }),
  leaveVattam: vi.fn().mockResolvedValue({ error: null }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("JoinVattamForm", () => {
  it("renders the can_help_with input", () => {
    render(<JoinVattamForm vattamId="v-1" vattamSlug="running" />);
    expect(screen.getByPlaceholderText(/beginners/i)).toBeInTheDocument();
  });

  it("renders all three availability checkboxes", () => {
    render(<JoinVattamForm vattamId="v-1" vattamSlug="running" />);
    expect(screen.getByRole("checkbox", { name: /answer questions/i })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /mentor someone/i })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /coffee chat/i })).toBeInTheDocument();
  });

  it("shows 'Join this Vattam' submit button for new members", () => {
    render(<JoinVattamForm vattamId="v-1" vattamSlug="running" />);
    expect(screen.getByRole("button", { name: /join this vattam/i })).toBeInTheDocument();
  });

  it("shows 'Save changes' submit button when editing existing membership", () => {
    render(
      <JoinVattamForm
        vattamId="v-1"
        vattamSlug="running"
        existingCanHelpWith={["Beginners"]}
        existingAvailability={["questions"]}
      />
    );
    expect(screen.getByRole("button", { name: /save changes/i })).toBeInTheDocument();
  });

  it("pre-populates can_help_with from existingCanHelpWith", () => {
    render(
      <JoinVattamForm
        vattamId="v-1"
        vattamSlug="running"
        existingCanHelpWith={["React", "TypeScript"]}
      />
    );
    const input = screen.getByPlaceholderText(/beginners/i) as HTMLInputElement;
    expect(input.value).toBe("React, TypeScript");
  });

  it("pre-checks availability checkboxes from existingAvailability", () => {
    render(
      <JoinVattamForm
        vattamId="v-1"
        vattamSlug="running"
        existingAvailability={["mentorship"]}
      />
    );
    expect(screen.getByRole("checkbox", { name: /mentor someone/i })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /answer questions/i })).not.toBeChecked();
  });

  it("includes hidden vattam_id input with correct value", () => {
    const { container } = render(<JoinVattamForm vattamId="v-42" vattamSlug="ai" />);
    const hidden = container.querySelector('input[name="vattam_id"]') as HTMLInputElement;
    expect(hidden?.value).toBe("v-42");
  });

  it("includes hidden vattam_slug input with correct value", () => {
    const { container } = render(<JoinVattamForm vattamId="v-1" vattamSlug="running" />);
    const hidden = container.querySelector('input[name="vattam_slug"]') as HTMLInputElement;
    expect(hidden?.value).toBe("running");
  });
});
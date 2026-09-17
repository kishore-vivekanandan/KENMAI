/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PersonCard } from "@/features/discovery/person-card";
import type { SharedPerson } from "@/lib/types/discovery";

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

function makePerson(overrides: Partial<SharedPerson> = {}): SharedPerson {
  return {
    profile_id: "user-2",
    display_name: "Bob",
    headline: "Engineer",
    avatar_url: null,
    shared_count: 1,
    shared_org_names: ["Org A"],
    shared_vouches: 0,
    matching_skills: [],
    shared_vattam_names: [],
    matching_topics: [],
    last_active_at: null,
    presence_enabled: false,
    is_verified: false,
    value_score: 1,
    ...overrides,
  };
}

describe("PersonCard - value signals", () => {
  it("shows no match badge and no signal chips when nothing matches", () => {
    render(<PersonCard person={makePerson()} />);
    expect(screen.queryByLabelText(/align with your interests/i)).toBeNull();
    expect(screen.queryByText("Org A")).toBeInTheDocument();
  });

  it("shows a skills badge and skill chips on skill match", () => {
    render(<PersonCard person={makePerson({ matching_skills: ["React"] })} />);
    expect(screen.getByLabelText("Their skills align with your interests")).toBeInTheDocument();
    expect(screen.getByText("React")).toBeInTheDocument();
  });

  it("shows a topics badge and chips when only want_to_learn interests match", () => {
    render(<PersonCard person={makePerson({ matching_topics: ["AI"] })} />);
    expect(screen.getByLabelText("Their learning goals align with your interests")).toBeInTheDocument();
    expect(screen.getByText("AI")).toBeInTheDocument();
  });

  it("combines the badge label when both skills and topics match", () => {
    render(<PersonCard person={makePerson({ matching_skills: ["React"], matching_topics: ["AI"] })} />);
    expect(
      screen.getByLabelText("Their skills and learning goals align with your interests")
    ).toBeInTheDocument();
  });

  it("renders shared Vattam names as chips", () => {
    render(<PersonCard person={makePerson({ shared_vattam_names: ["Books", "Sports"] })} />);
    expect(screen.getByText("Books")).toBeInTheDocument();
    expect(screen.getByText("Sports")).toBeInTheDocument();
  });
});

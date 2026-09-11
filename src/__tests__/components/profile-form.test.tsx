/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProfileForm } from "@/features/profiles/profile-form";

vi.mock("@/features/profiles/actions", () => ({
  updateProfile: vi.fn().mockResolvedValue({ error: null }),
  updateProfileSkills: vi.fn().mockResolvedValue({ error: null }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("ProfileForm", () => {
  it("renders all four fields", () => {
    render(
      <ProfileForm displayName={null} headline={null} location={null} bio={null} />
    );
    expect(screen.getByPlaceholderText(/your name/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/frankfurt/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/building kaenmai/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/a sentence about you/i)).toBeInTheDocument();
  });

  it("pre-populates Name field", () => {
    render(
      <ProfileForm displayName="Alice" headline={null} location={null} bio={null} />
    );
    expect((screen.getByPlaceholderText(/your name/i) as HTMLInputElement).value).toBe("Alice");
  });

  it("pre-populates Headline field", () => {
    render(
      <ProfileForm displayName={null} headline="Builder" location={null} bio={null} />
    );
    expect((screen.getByPlaceholderText(/building kaenmai/i) as HTMLInputElement).value).toBe("Builder");
  });

  it("pre-populates Location field", () => {
    render(
      <ProfileForm displayName={null} headline={null} location="Chennai" bio={null} />
    );
    expect((screen.getByPlaceholderText(/frankfurt/i) as HTMLInputElement).value).toBe("Chennai");
  });

  it("pre-populates Bio field", () => {
    render(
      <ProfileForm displayName={null} headline={null} location={null} bio="Hello world" />
    );
    expect((screen.getByPlaceholderText(/a sentence about you/i) as HTMLTextAreaElement).value).toBe("Hello world");
  });

  it("renders empty strings for null props", () => {
    render(
      <ProfileForm displayName={null} headline={null} location={null} bio={null} />
    );
    expect((screen.getByPlaceholderText(/your name/i) as HTMLInputElement).value).toBe("");
  });

  it("shows Save profile submit button", () => {
    render(
      <ProfileForm displayName={null} headline={null} location={null} bio={null} />
    );
    expect(screen.getByRole("button", { name: /save profile/i })).toBeInTheDocument();
  });

  it("shows no error alert initially", () => {
    render(
      <ProfileForm displayName={null} headline={null} location={null} bio={null} />
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
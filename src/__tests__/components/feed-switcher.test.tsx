/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FeedSwitcher } from "@/features/posts/components/feed-switcher";
import { useRouter, useSearchParams } from "next/navigation";

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  useSearchParams: vi.fn(),
}));

describe("FeedSwitcher", () => {
  const mockPush = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (useRouter as any).mockReturnValue({ push: mockPush });
  });

  it("renders correctly in default 'everyone' view", () => {
    (useSearchParams as any).mockReturnValue({
      get: (key: string) => (key === 'view' ? null : null),
      toString: () => "",
    });

    render(<FeedSwitcher />);
    expect(screen.getByText("Kaenmai")).toBeInTheDocument();
    expect(screen.getByText("My Posts")).toBeInTheDocument();
  });

  it("calls router.push with view=me when Me button is clicked", () => {
    (useSearchParams as any).mockReturnValue({
      get: (key: string) => (key === 'view' ? 'everyone' : null),
      toString: () => "view=everyone",
    });

    render(<FeedSwitcher />);
    const meButton = screen.getByText("My Posts");
    fireEvent.click(meButton);

    expect(mockPush).toHaveBeenCalledWith("/feed?view=me");
  });

  it("calls router.push with no view parameter when Everyone button is clicked from 'me' view", () => {
    (useSearchParams as any).mockReturnValue({
      get: (key: string) => (key === 'view' ? 'me' : null),
      toString: () => "view=me",
    });

    render(<FeedSwitcher />);
    const everyoneButton = screen.getByText("Kaenmai");
    fireEvent.click(everyoneButton);

    expect(mockPush).toHaveBeenCalledWith("/feed?");
  });
});
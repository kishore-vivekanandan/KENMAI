/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { FeedPostsArea } from "@/features/posts/components/feed-posts-area";
import { useRouter, useSearchParams } from "next/navigation";

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(),
  useSearchParams: vi.fn(),
}));

const mockPush = vi.fn();

/** The dimmed posts region is the wrapper around the rendered children. */
function getPostsRegion() {
  const parent = screen.getByText("Post one").parentElement as HTMLElement | null;
  if (!parent) throw new Error("posts region not found");
  return parent;
}

function mockSearchParams(query = "") {
  (useSearchParams as any).mockReturnValue({
    get: (key: string) => {
      const value = new URLSearchParams(query).get(key);
      return value;
    },
    toString: () => query,
  });
}

describe("FeedPostsArea", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    (useRouter as any).mockReturnValue({ push: mockPush });
    mockSearchParams();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders the posts and switcher without dimming while idle", () => {
    render(
      <FeedPostsArea view="everyone">
        <p>Post one</p>
      </FeedPostsArea>
    );

    expect(screen.getByText("Kaenmai")).toBeInTheDocument();
    expect(screen.getByText("My Posts")).toBeInTheDocument();
    const region = getPostsRegion();
    // NOTE: assert on the `inert` attribute, not the `.inert` property — jsdom
    // does not implement the reflected IDL property.
    expect(region).not.toHaveAttribute("inert");
    expect(region.style.opacity).toBe("1");
  });

  it("keeps the old posts visible but dims and disables them on switch", () => {
    render(
      <FeedPostsArea view="everyone">
        <p>Post one</p>
      </FeedPostsArea>
    );

    fireEvent.click(screen.getByText("My Posts"));

    expect(mockPush).toHaveBeenCalledWith("/feed?view=me");
    const region = getPostsRegion();
    // Old posts stay visible (not replaced by placeholder cards)…
    expect(screen.getByText("Post one")).toBeInTheDocument();
    // …but are dimmed and inert while the new view loads.
    expect(region).toHaveAttribute("inert");
    expect(region.style.opacity).toBe("0.45");
    expect(region).toHaveAttribute("aria-busy", "true");
  });

  it("releases the dimmed state once the new view's render arrives", () => {
    const { rerender } = render(
      <FeedPostsArea view="everyone">
        <p>Post one</p>
      </FeedPostsArea>
    );

    fireEvent.click(screen.getByText("My Posts"));
    expect(getPostsRegion()).toHaveAttribute("inert");

    // The server render for view=me has landed (view prop flips in the same
    // render the new posts arrive).
    rerender(
      <FeedPostsArea view="me">
        <p>Post one</p>
      </FeedPostsArea>
    );

    const region = getPostsRegion();
    expect(region).not.toHaveAttribute("inert");
    expect(region.style.opacity).toBe("1");
  });

  it("does nothing when the active tab is clicked", () => {
    mockSearchParams("view=me");
    render(
      <FeedPostsArea view="me">
        <p>Post one</p>
      </FeedPostsArea>
    );

    fireEvent.click(screen.getByText("My Posts"));

    expect(mockPush).not.toHaveBeenCalled();
    const region = getPostsRegion();
    expect(region).not.toHaveAttribute("inert");
    expect(region.style.opacity).toBe("1");
  });

  it("releases a stuck dimmed state after the fail-soft timeout", () => {
    vi.useFakeTimers();
    render(
      <FeedPostsArea view="everyone">
        <p>Post one</p>
      </FeedPostsArea>
    );

    fireEvent.click(screen.getByText("My Posts"));
    expect(getPostsRegion()).toHaveAttribute("inert");

    // Navigation never resolves to a changed view (e.g. a fast A→B→A click
    // whose final URL equals the starting URL) — the timeout must release it.
    act(() => {
      vi.advanceTimersByTime(8000);
    });

    expect(getPostsRegion()).not.toHaveAttribute("inert");
    expect(getPostsRegion().style.opacity).toBe("1");
  });

  it("does not swallow a rapid second switch (A→B→A issues both navigations)", () => {
    render(
      <FeedPostsArea view="everyone">
        <p>Post one</p>
      </FeedPostsArea>
    );

    fireEvent.click(screen.getByText("My Posts"));
    fireEvent.click(screen.getByText("Kaenmai"));

    expect(mockPush).toHaveBeenNthCalledWith(1, "/feed?view=me");
    expect(mockPush).toHaveBeenNthCalledWith(2, "/feed?");
  });
});
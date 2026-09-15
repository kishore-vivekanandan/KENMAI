/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AppealForm } from "@/app/auth/appeal-request/appeal-form";

// The form binds to submitAppealRequest via useActionState; a no-op is enough
// to exercise pre-fill + the Back control.
vi.mock("@/app/auth/actions", () => ({
  submitAppealRequest: vi.fn().mockResolvedValue({ success: "ok" }),
}));

const back = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ back }) }));
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

describe("AppealForm — pre-fill from a removed post/comment", () => {
  it("pre-fills email, appeal type, and target id, leaving only the reason", () => {
    render(
      <AppealForm email="kishore@example.com" profileId="prof-1" type="post" targetId="post-123" cameFromContent />
    );

    expect((screen.getByPlaceholderText(/email@example.com/i) as HTMLInputElement).value).toBe("kishore@example.com");
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("post");
    expect((screen.getByPlaceholderText(/post or profile id/i) as HTMLInputElement).value).toBe("post-123");
    expect((screen.getByPlaceholderText(/explain why/i) as HTMLTextAreaElement).value).toBe("");
  });

  it("carries the session profile id in the hidden field", () => {
    const { container } = render(
      <AppealForm email="k@example.com" profileId="prof-9" type="comment" targetId="c-1" cameFromContent />
    );
    const hidden = container.querySelector('input[name="profileId"]') as HTMLInputElement;
    expect(hidden.value).toBe("prof-9");
  });

  it("shows a Back button that returns to the previous page when arriving from content", () => {
    render(<AppealForm email="k@example.com" profileId="p1" type="post" targetId="x" cameFromContent />);
    const backBtn = screen.getByRole("button", { name: /^← back$/i });
    backBtn.click();
    expect(back).toHaveBeenCalled();
  });
});

describe("AppealForm — standalone (suspended user, not from content)", () => {
  it("shows 'Back to sign in' link and empty fields when there's no session or params", () => {
    render(<AppealForm email="" profileId="" cameFromContent={false} />);
    expect(screen.getByRole("link", { name: /back to sign in/i })).toHaveAttribute("href", "/login");
    expect((screen.getByPlaceholderText(/email@example.com/i) as HTMLInputElement).value).toBe("");
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("account");
  });
});

"use client";

import { useTransition } from "react";
import { markOnboarded } from "./actions";

/**
 * Proceeds past the welcome step. Marks the user onboarded (so it isn't shown
 * again) and lands them on the feed. Label adapts: a confident "Continue" once
 * they've added an affiliation, a quiet "I'll do this later" if they're skipping.
 */
export function OnboardingContinue({ hasAffiliation }: { hasAffiliation: boolean }) {
  const [isPending, startTransition] = useTransition();

  function proceed() {
    startTransition(async () => {
      await markOnboarded();
    });
  }

  if (hasAffiliation) {
    return (
      <button
        type="button"
        onClick={proceed}
        disabled={isPending}
        className="k-btn-primary"
        style={{ alignSelf: "flex-start" }}
      >
        {isPending ? "…" : "Continue to Kaenmai →"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={proceed}
      disabled={isPending}
      className="k-btn-ghost"
      style={{ alignSelf: "flex-start", fontSize: "0.85rem", color: "var(--text-muted)" }}
    >
      {isPending ? "…" : "I'll do this later"}
    </button>
  );
}

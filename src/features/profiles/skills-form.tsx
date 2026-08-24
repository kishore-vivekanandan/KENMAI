"use client";

import { useActionState } from "react";
import { updateProfileSkills, type ActionResult } from "./actions";

const initialState: ActionResult | undefined = undefined;

export function SkillsForm({
  skills,
  interests,
}: {
  skills: string[];
  interests: string[];
}) {
  const [state, formAction, isPending] = useActionState(
    updateProfileSkills,
    initialState
  );

  return (
    <form
      action={formAction}
      style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
    >
      <label className="k-label">
        Skills
        <span className="k-label-hint">(comma-separated)</span>
        <input
          name="skills"
          defaultValue={skills.join(", ")}
          placeholder="e.g. React, Product strategy, Python"
          className="k-input"
          style={{
            marginTop: "0.35rem",
            textTransform: "none",
            letterSpacing: "normal",
            fontWeight: 400,
          }}
        />
      </label>

      <label className="k-label">
        Interests
        <span className="k-label-hint">(comma-separated)</span>
        <input
          name="interests"
          defaultValue={interests.join(", ")}
          placeholder="e.g. Ultramarathons, Stoicism, Cooking"
          className="k-input"
          style={{
            marginTop: "0.35rem",
            textTransform: "none",
            letterSpacing: "normal",
            fontWeight: 400,
          }}
        />
      </label>

      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <button
          type="submit"
          disabled={isPending}
          className="k-btn-primary"
          style={{ height: "38px", fontSize: "0.85rem" }}
        >
          {isPending ? "Saving…" : "Save"}
        </button>
        {state?.error === null && !isPending && (
          <span
            style={{ fontSize: "0.82rem", color: "var(--teal)", fontWeight: 500 }}
          >
            ✓ Saved
          </span>
        )}
        {state?.error && (
          <span role="alert" style={{ fontSize: "0.82rem", color: "#dc2626" }}>
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { joinVattam, type ActionResult } from "./actions";
import type { AvailabilityKind } from "@/lib/types/vattam";

const AVAILABILITY_OPTIONS: { value: AvailabilityKind; label: string }[] = [
  { value: "questions",   label: "Answer questions" },
  { value: "mentorship",  label: "Mentor someone" },
  { value: "coffee_chat", label: "Coffee chat" },
];

const initialState: ActionResult | undefined = undefined;

export function JoinVattamForm({
  vattamId,
  vattamSlug,
  existingCanHelpWith = [],
  existingAvailability = [],
  existingHereToLearn = false,
}: {
  vattamId: string;
  vattamSlug: string;
  existingCanHelpWith?: string[];
  existingAvailability?: AvailabilityKind[];
  existingHereToLearn?: boolean;
}) {
  const isEditing = existingCanHelpWith.length > 0 || existingAvailability.length > 0 || existingHereToLearn;
  const [state, formAction, isPending] = useActionState(joinVattam, initialState);

  return (
    <form
      action={formAction}
      style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
    >
      <input type="hidden" name="vattam_id" value={vattamId} />
      <input type="hidden" name="vattam_slug" value={vattamSlug} />

      <label className="k-label">
        What can you help with?
        <span className="k-label-hint">(optional — comma-separated)</span>
        <input
          name="can_help_with"
          defaultValue={existingCanHelpWith.join(", ")}
          placeholder="e.g. Beginners, Strategy, Career advice"
          className="k-input"
          style={{
            marginTop: "0.35rem",
            textTransform: "none",
            letterSpacing: "normal",
            fontWeight: 400,
          }}
        />
      </label>

      <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
        <legend
          className="k-label"
          style={{ marginBottom: "0.5rem", float: "none" }}
        >
          Availability
          <span className="k-label-hint">(optional)</span>
        </legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
          {AVAILABILITY_OPTIONS.map(({ value, label }) => (
            <label
              key={value}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                fontSize: "0.875rem",
                cursor: "pointer",
                color: "var(--text-secondary)",
              }}
            >
              <input
                type="checkbox"
                name={`availability_${value}`}
                defaultChecked={existingAvailability.includes(value)}
                style={{
                  width: "15px",
                  height: "15px",
                  accentColor: "var(--teal)",
                  cursor: "pointer",
                }}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", cursor: "pointer", color: "var(--text-secondary)" }}>
        <input
          type="checkbox"
          name="here_to_learn"
          defaultChecked={existingHereToLearn}
          style={{ width: "15px", height: "15px", accentColor: "var(--teal)", cursor: "pointer" }}
        />
        I&rsquo;m here to learn
      </label>

      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <button
          type="submit"
          disabled={isPending}
          className="k-btn-primary"
          style={{ height: "38px", fontSize: "0.85rem" }}
        >
          {isPending
            ? (isEditing ? "Saving…" : "Joining…")
            : (isEditing ? "Save changes" : "Join this Vattam")}
        </button>
        {state?.error === null && !isPending && (
          <span style={{ fontSize: "0.82rem", color: "var(--teal)", fontWeight: 500 }}>
            ✓ {isEditing ? "Saved" : "Joined"}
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

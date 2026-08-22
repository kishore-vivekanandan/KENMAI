"use client";

import { useActionState } from "react";
import { updateProfile, type ActionResult } from "./actions";

type ProfileFormProps = {
  displayName: string | null;
  headline: string | null;
  location: string | null;
  bio: string | null;
};

const initialState: ActionResult | undefined = undefined;

export function ProfileForm({ displayName, headline, location, bio }: ProfileFormProps) {
  const [state, formAction, isPending] = useActionState(updateProfile, initialState);

  return (
    <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        <label className="k-label">
          Name
          <input
            name="display_name"
            defaultValue={displayName ?? ""}
            placeholder="Your name"
            className="k-input"
            style={{ marginTop: "0.35rem", textTransform: "none", letterSpacing: "normal", fontWeight: 400 }}
          />
        </label>

        <label className="k-label">
          Location
          <input
            name="location"
            defaultValue={location ?? ""}
            placeholder="e.g. Frankfurt, Germany"
            className="k-input"
            style={{ marginTop: "0.35rem", textTransform: "none", letterSpacing: "normal", fontWeight: 400 }}
          />
        </label>
      </div>

      <label className="k-label">
        Headline
        <input
          name="headline"
          defaultValue={headline ?? ""}
          placeholder="e.g. Building Kaenmai · ex-SAP"
          className="k-input"
          style={{ marginTop: "0.35rem", textTransform: "none", letterSpacing: "normal", fontWeight: 400 }}
        />
      </label>

      <label className="k-label">
        Bio
        <textarea
          name="bio"
          defaultValue={bio ?? ""}
          placeholder="A sentence about you."
          rows={3}
          className="k-input"
          style={{ marginTop: "0.35rem", resize: "none", textTransform: "none", letterSpacing: "normal", fontWeight: 400 }}
        />
      </label>

      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <button
          type="submit"
          disabled={isPending}
          className="k-btn-primary"
          style={{ height: "38px", fontSize: "0.85rem" }}
        >
          {isPending ? "Saving…" : "Save profile"}
        </button>
        {state?.error === null && !isPending && (
          <span style={{ fontSize: "0.82rem", color: "var(--teal)", fontWeight: 500 }}>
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

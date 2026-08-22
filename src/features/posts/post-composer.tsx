"use client";

import { useActionState, useEffect, useState } from "react";
import { createPost, type ActionResult } from "./actions";

const initialState: ActionResult | undefined = undefined;

export function PostComposer() {
  const [state, formAction, isPending] = useActionState(createPost, initialState);
  const [clearKey, setClearKey] = useState(0);
  useEffect(() => {
    if (state?.error === null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setClearKey((k) => k + 1);
    }
  }, [state]);

  return (
    <form
      action={formAction}
      className="k-card"
      style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
    >
      <textarea
        key={clearKey}
        name="body"
        rows={3}
        maxLength={3000}
        placeholder="Share something with your Kaenmai…"
        className="k-input"
        style={{ resize: "none" }}
      />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "0.75rem" }}>
        {state?.error && (
          <span role="alert" style={{ fontSize: "0.82rem", color: "#dc2626" }}>
            {state.error}
          </span>
        )}
        <button
          type="submit"
          disabled={isPending}
          className="k-btn-primary"
          style={{ height: "38px", fontSize: "0.85rem" }}
        >
          {isPending ? "Posting…" : "Post"}
        </button>
      </div>
    </form>
  );
}

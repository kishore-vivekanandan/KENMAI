"use client";

import { useState, useTransition } from "react";
import { requestAccountDeletion } from "./account-actions";

export function DeleteAccountButton() {
  const [step, setStep] = useState<"idle" | "confirm">("idle");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const result = await requestAccountDeletion();
      if ("error" in result) setError(result.error);
    });
  }

  if (step === "confirm") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", maxWidth: 420 }}>
        <div style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.2)", borderRadius: "10px", padding: "0.85rem 1rem" }}>
          <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "#dc2626", margin: "0 0 0.4rem" }}>
            Are you sure you want to delete your account?
          </p>
          <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.55 }}>
            Your account will be scheduled for permanent deletion in <strong>30 days</strong>.
            During this period your profile will be invisible to others and you can cancel at any time.
            After 30 days all your data will be permanently deleted and cannot be recovered.
          </p>
        </div>
        {error && <span role="alert" style={{ fontSize: "0.82rem", color: "#dc2626" }}>{error}</span>}
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isPending}
            style={{ height: "38px", padding: "0 1.25rem", borderRadius: "999px", background: "#dc2626", color: "#fff", fontWeight: 600, fontSize: "0.85rem", border: "none", cursor: "pointer", fontFamily: "inherit", opacity: isPending ? 0.6 : 1 }}
          >
            {isPending ? "Scheduling deletion…" : "Yes, delete my account"}
          </button>
          <button
            type="button"
            onClick={() => setStep("idle")}
            disabled={isPending}
            className="k-btn-outline"
            style={{ height: "38px", fontSize: "0.85rem" }}
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setStep("confirm")}
      style={{ height: "38px", padding: "0 1.25rem", borderRadius: "999px", background: "none", color: "#dc2626", fontWeight: 600, fontSize: "0.85rem", border: "1.5px solid rgba(220,38,38,0.35)", cursor: "pointer", fontFamily: "inherit" }}
    >
      Delete account
    </button>
  );
}

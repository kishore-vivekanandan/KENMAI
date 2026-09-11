"use client";

import { useActionState } from "react";
import { submitRecoveryRequest } from "@/app/auth/actions";

export default function RecoveryRequestPage() {
  const [state, formAction, isPending] = useActionState(submitRecoveryRequest, undefined);
  const isSubmitted = !!(state && "success" in state);

  return (
    <div className="k-page" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem", gap: "2rem" }}>
      <div style={{ maxWidth: "400px", width: "100%", textAlign: "center" }}>
        <h1 className="k-h1" style={{ marginBottom: "0.5rem" }}>Account Recovery</h1>
        <p className="k-text-muted" style={{ marginBottom: "2rem" }}>
          Lost access to your Google or LinkedIn account? Please provide the details below and our administrators will verify your identity.
        </p>

        <form 
          action={formAction} 
          style={{ display: "flex", flexDirection: "column", gap: "1rem", textAlign: "left" }}
        >
          <div className="k-form-group">
            <label className="k-label">Full Name</label>
            <input 
              name="fullName" 
              type="text" 
              className="k-input" 
              required 
              placeholder="John Doe"
            />
          </div>

          <div className="k-form-group">
            <label className="k-label">Email associated with account</label>
            <input 
              name="requestedEmail" 
              type="email" 
              className="k-input" 
              required 
              placeholder="email@example.com"
            />
          </div>

          <div className="k-form-group">
            <label className="k-label">Current contact email</label>
            <input 
              name="contactEmail" 
              type="email" 
              className="k-input" 
              required 
              placeholder="reachable@example.com"
            />
          </div>

          <div className="k-form-group">
            <label className="k-label">Proof of Identity</label>
            <textarea 
              name="proofText" 
              className="k-input" 
              required 
              style={{ minHeight: "120px", resize: "vertical" }}
              placeholder="Describe something only you would know, such as a specific la conversation or an affiliation you had..."
            />
          </div>

          {state && "error" in state && (
            <div className="k-error-msg" style={{ padding: "0.5rem", borderRadius: "4px", backgroundColor: "rgba(255,0,0,0.1)", color: "red", fontSize: "0.875rem" }}>
              {state.error}
            </div>
          )}

          {state && "success" in state && (
            <div className="k-success-msg" style={{ padding: "0.5rem", borderRadius: "4px", backgroundColor: "rgba(0,255,0,0.1)", color: "green", fontSize: "0.875rem" }}>
              {state.success}
            </div>
          )}

          <button
            type="submit"
            className="k-btn k-btn-primary"
            disabled={isPending || isSubmitted}
          >
            {isPending ? "Submitting..." : "Submit Recovery Request"}
          </button>
        </form>
      </div>
    </div>
  );
}

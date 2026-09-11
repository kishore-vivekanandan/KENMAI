"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState } from "react";
import { submitRecoveryRequest } from "@/app/auth/actions";

const darkInput = { background: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.12)", color: "#fff" } as const;
const labelStyle = { fontSize: "0.72rem", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "rgba(255,255,255,0.42)", marginBottom: "0.35rem", display: "block" } as const;

export default function RecoveryRequestPage() {
  const [state, formAction, isPending] = useActionState(submitRecoveryRequest, undefined);
  const isSubmitted = !!(state && "success" in state);

  return (
    <div className="k-login">
      <div className="k-login-card">
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" }}>
          <Image src="/logo-white.png" alt="Kaenmai" width={48} height={48} />
          <div style={{ textAlign: "center" }}>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "1.2rem", fontWeight: 700, color: "#fff", margin: 0 }}>
              Account Recovery
            </p>
            <p style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.42)", margin: "0.25rem 0 0", lineHeight: 1.5 }}>
              Lost access to your Google or LinkedIn account? Provide the details below and our administrators will verify your identity.
            </p>
          </div>
        </div>

        {isSubmitted ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem", textAlign: "center" }}>
            <p style={{ fontSize: "0.9rem", color: "rgba(255,255,255,0.80)", margin: 0, lineHeight: 1.6 }}>
              {(state as { success: string }).success}
            </p>
          </div>
        ) : (
          <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: "0.9rem", width: "100%" }}>
            <div>
              <label className="k-label" style={labelStyle}>Full name</label>
              <input name="fullName" type="text" required placeholder="John Doe" className="k-input" style={darkInput} />
            </div>

            <div>
              <label className="k-label" style={labelStyle}>Email associated with account</label>
              <input name="requestedEmail" type="email" required placeholder="email@example.com" className="k-input" style={darkInput} />
            </div>

            <div>
              <label className="k-label" style={labelStyle}>Current contact email</label>
              <input name="contactEmail" type="email" required placeholder="reachable@example.com" className="k-input" style={darkInput} />
            </div>

            <div>
              <label className="k-label" style={labelStyle}>Proof of identity</label>
              <textarea
                name="proofText"
                required
                className="k-input"
                style={{ ...darkInput, minHeight: "110px", resize: "vertical" }}
                placeholder="Describe something only you would know, such as a specific conversation or an affiliation you had…"
              />
            </div>

            {state && "error" in state && (
              <p role="alert" style={{ fontSize: "0.82rem", color: "#fca5a5", margin: 0, lineHeight: 1.5 }}>{state.error}</p>
            )}

            <button
              type="submit"
              disabled={isPending}
              style={{
                height: "44px", borderRadius: "999px", background: "var(--teal)",
                color: "#fff", fontWeight: 600, fontSize: "0.9rem", border: "none",
                cursor: "pointer", fontFamily: "inherit", opacity: isPending ? 0.6 : 1,
                width: "100%",
              }}
            >
              {isPending ? "Submitting…" : "Submit recovery request"}
            </button>
          </form>
        )}

        <Link href="/login" style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.45)", textDecoration: "none", textAlign: "center" }}>
          ← Back to sign in
        </Link>
      </div>
    </div>
  );
}

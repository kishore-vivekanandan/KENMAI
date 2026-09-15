"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { submitAppealRequest } from "@/app/auth/actions";

const darkInput = { background: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.12)", color: "#fff" } as const;
const labelStyle = { fontSize: "0.72rem", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "rgba(255,255,255,0.42)", marginBottom: "0.35rem", display: "block" } as const;

/**
 * The appeal form. Pre-fill values come from the server page: `email` and
 * `profileId` from the session, `type`/`targetId` from the deep-link the removed-
 * content banner builds. `cameFromContent` is true when the user arrived from a
 * post/comment (type + id present) — then "Back" returns to that page instead of
 * routing a logged-in user to the sign-in screen.
 */
export function AppealForm({
  email,
  profileId,
  type,
  targetId,
  cameFromContent,
}: {
  email: string;
  profileId: string;
  type?: "account" | "post" | "comment";
  targetId?: string;
  cameFromContent: boolean;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(submitAppealRequest, undefined);
  const isSubmitted = !!(state && "success" in state);

  return (
    <div className="k-login">
      <div className="k-login-card">
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" }}>
          <Image src="/logo-white.png" alt="Kaenmai" width={48} height={48} />
          <div style={{ textAlign: "center" }}>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "1.2rem", fontWeight: 700, color: "#fff", margin: 0 }}>
              Appeal Decision
            </p>
            <p style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.42)", margin: "0.25rem 0 0", lineHeight: 1.5 }}>
              Believe a mistake was made? Provide the details below and we will review your appeal.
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
            <div style={{ display: "flex", gap: "0.9rem" }}>
              <div style={{ flex: 1 }}>
                <label className="k-label" style={labelStyle}>Your Email</label>
                <input name="requesterEmail" type="email" required placeholder="email@example.com" className="k-input" style={darkInput} defaultValue={email} />
              </div>
              <div style={{ flex: 1 }}>
                <label className="k-label" style={labelStyle}>Appeal Type</label>
                <select name="targetType" required className="k-input" style={darkInput} defaultValue={type}>
                  <option value="account">Account Suspension</option>
                  <option value="post">Post Removal</option>
                  <option value="comment">Comment Removal</option>
                </select>
              </div>
            </div>

            <div>
              <label className="k-label" style={labelStyle}>Target ID (if known)</label>
              <input
                name="targetId"
                type="text"
                required
                placeholder="Post or Profile ID"
                className="k-input"
                style={darkInput}
                defaultValue={targetId}
              />
              <p style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.42)", marginTop: "0.3rem" }}>
                The unique identifier for the content or profile being appealed.
              </p>
            </div>

            <div>
              <label className="k-label" style={labelStyle}>Reason for Appeal</label>
              <textarea
                name="reason"
                required
                className="k-input"
                style={{ ...darkInput, minHeight: "110px", resize: "vertical" }}
                placeholder="Explain why this decision should be reversed..."
              />
            </div>

            <input type="hidden" name="profileId" value={profileId} />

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
              {isPending ? "Submitting…" : "Submit appeal request"}
            </button>
          </form>
        )}

        {cameFromContent ? (
          <button
            type="button"
            onClick={() => router.back()}
            style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.45)", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", textAlign: "center" }}
          >
            ← Back
          </button>
        ) : (
          <Link href="/login" style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.45)", textDecoration: "none", textAlign: "center" }}>
            ← Back to sign in
          </Link>
        )}
      </div>
    </div>
  );
}

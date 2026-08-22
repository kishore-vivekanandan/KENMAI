"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset } from "@/app/auth/actions";

export default function ResetPasswordPage() {
  const [state, formAction, isPending] = useActionState(requestPasswordReset, undefined);

  return (
    <div className="k-login">
      <div className="k-login-card">
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" }}>
          <Image src="/logo-white.png" alt="Kaenmai" width={48} height={48} />
          <div style={{ textAlign: "center" }}>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "1.2rem", fontWeight: 700, color: "#fff", margin: 0 }}>
              Reset your password
            </p>
            <p style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.42)", margin: "0.25rem 0 0" }}>
              We&apos;ll send you a link to reset it
            </p>
          </div>
        </div>

        {state && "success" in state ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem", textAlign: "center" }}>
            <p style={{ fontSize: "0.9rem", color: "rgba(255,255,255,0.80)", margin: 0, lineHeight: 1.6 }}>
              If <strong style={{ color: "#fff" }}>{state.success}</strong> has an account,<br />
              a reset link is on its way.
            </p>
            <p style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.42)", margin: 0 }}>
              Check your inbox and spam folder.
            </p>
          </div>
        ) : (
          <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: "0.65rem", width: "100%" }}>
            <input
              name="email"
              type="email"
              placeholder="Your email address"
              required
              autoComplete="email"
              className="k-input"
              style={{ background: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.12)", color: "#fff" }}
            />
            {state?.error && (
              <p role="alert" style={{ fontSize: "0.82rem", color: "#fca5a5", margin: 0 }}>{state.error}</p>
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
              {isPending ? "Sending…" : "Send reset link"}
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

"use client";

import Image from "next/image";
import { useActionState } from "react";
import { updatePassword } from "@/app/auth/actions";

export default function UpdatePasswordPage() {
  const [state, formAction, isPending] = useActionState(updatePassword, undefined);

  return (
    <div className="k-login">
      <div className="k-login-card">
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" }}>
          <Image src="/logo-white.png" alt="Kaenmai" width={48} height={48} />
          <div style={{ textAlign: "center" }}>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "1.2rem", fontWeight: 700, color: "#fff", margin: 0 }}>
              Set a new password
            </p>
            <p style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.42)", margin: "0.25rem 0 0" }}>
              Choose a strong password for your account
            </p>
          </div>
        </div>

        <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: "0.65rem", width: "100%" }}>
          <input
            name="password"
            type="password"
            placeholder="New password (min. 8 characters)"
            required
            minLength={8}
            autoComplete="new-password"
            className="k-input"
            style={{ background: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.12)", color: "#fff" }}
          />
          <input
            name="confirm"
            type="password"
            placeholder="Confirm new password"
            required
            minLength={8}
            autoComplete="new-password"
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
            {isPending ? "Updating…" : "Update password"}
          </button>
        </form>
      </div>
    </div>
  );
}

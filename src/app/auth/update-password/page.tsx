"use client";

import Image from "next/image";
import { useState, useActionState } from "react";
import { updatePassword } from "@/app/auth/actions";

function PasswordInput({ name, placeholder, autoComplete }: { name: string; placeholder: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: "relative", width: "100%" }}>
      <input
        name={name}
        type={show ? "text" : "password"}
        placeholder={placeholder}
        required
        minLength={8}
        autoComplete={autoComplete}
        className="k-input"
        style={{ background: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.12)", color: "#fff", paddingRight: "2.5rem" }}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide password" : "Show password"}
        style={{
          position: "absolute", right: "0.65rem", top: "50%", transform: "translateY(-50%)",
          background: "none", border: "none", cursor: "pointer", padding: "0.15rem",
          color: "rgba(255,255,255,0.38)", display: "flex", alignItems: "center",
          transition: "color 0.15s",
        }}
        onMouseOver={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.75)")}
        onMouseOut={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.38)")}
      >
        {show ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/>
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
        )}
      </button>
    </div>
  );
}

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
          <PasswordInput name="password" placeholder="New password (min. 8 characters)" autoComplete="new-password" />
          <PasswordInput name="confirm" placeholder="Confirm new password" autoComplete="new-password" />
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

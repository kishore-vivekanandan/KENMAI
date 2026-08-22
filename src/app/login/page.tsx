"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition, useActionState } from "react";
import { createClient } from "@/lib/supabase/client";
import { signUpWithEmail, signInWithEmail } from "@/app/auth/actions";

type Tab = "signin" | "signup";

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

export default function LoginPage() {
  const [tab, setTab] = useState<Tab>("signin");
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [redirectingProvider, setRedirectingProvider] = useState<"google" | "linkedin" | null>(null);

  async function signIn(provider: "google" | "linkedin_oidc") {
    setOauthError(null);
    setRedirectingProvider(provider === "linkedin_oidc" ? "linkedin" : "google");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) { setOauthError(error.message); setRedirectingProvider(null); }
  }

  const isOAuthRedirecting = redirectingProvider !== null;

  return (
    <div className="k-login">
      <div className="k-login-card">
        {/* Logo */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" }}>
          <Image src="/logo-white.png" alt="Kaenmai" width={60} height={60} />
          <div style={{ textAlign: "center" }}>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "1.4rem", fontWeight: 700, color: "#fff", letterSpacing: "-0.02em", margin: 0 }}>
              Kaenmai
            </p>
            <p style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.42)", margin: "0.25rem 0 0" }}>
              Sign in to connect with people from your affiliations
            </p>
          </div>
        </div>

        {/* OAuth buttons — recommended */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", width: "100%" }}>
          <button
            onClick={() => signIn("google")}
            disabled={isOAuthRedirecting}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: "0.75rem", width: "100%", height: "44px",
              borderRadius: "999px", background: "#fff", color: "#1a1a1a",
              fontWeight: 600, fontSize: "0.88rem", border: "none", cursor: "pointer",
              fontFamily: "inherit", opacity: isOAuthRedirecting ? 0.6 : 1,
            }}
          >
            <GoogleMark />
            {redirectingProvider === "google" ? "Redirecting…" : "Continue with Google"}
          </button>
          <button
            onClick={() => signIn("linkedin_oidc")}
            disabled={isOAuthRedirecting}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: "0.75rem", width: "100%", height: "44px",
              borderRadius: "999px", background: "#0A66C2", color: "#fff",
              fontWeight: 600, fontSize: "0.88rem", border: "none", cursor: "pointer",
              fontFamily: "inherit", opacity: isOAuthRedirecting ? 0.6 : 1,
            }}
          >
            <LinkedInMark />
            {redirectingProvider === "linkedin" ? "Redirecting…" : "Continue with LinkedIn"}
          </button>
        </div>

        {/* Divider */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", width: "100%" }}>
          <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.10)" }} />
          <span style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.28)", whiteSpace: "nowrap" }}>or use email</span>
          <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.10)" }} />
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", width: "100%", borderRadius: "8px", background: "rgba(255,255,255,0.07)", padding: "3px" }}>
          {(["signin", "signup"] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              style={{
                flex: 1, height: "34px", borderRadius: "6px", border: "none",
                fontFamily: "inherit", fontSize: "0.85rem", fontWeight: 600, cursor: "pointer",
                transition: "all 0.15s",
                background: tab === t ? "#fff" : "transparent",
                color: tab === t ? "var(--navy)" : "rgba(255,255,255,0.55)",
              }}
            >
              {t === "signin" ? "Sign in" : "Sign up"}
            </button>
          ))}
        </div>

        {/* Email/password form */}
        {tab === "signin" ? (
          <SignInForm />
        ) : (
          <SignUpForm />
        )}

        {oauthError && (
          <p role="alert" style={{ fontSize: "0.82rem", color: "#fca5a5", textAlign: "center", margin: 0 }}>
            {oauthError}
          </p>
        )}

        <p style={{ fontSize: "0.72rem", color: "rgba(255,255,255,0.28)", textAlign: "center", margin: 0 }}>
          By continuing you agree to our{" "}
          <a href="/terms" style={{ color: "rgba(255,255,255,0.45)", textDecoration: "underline" }}>Terms</a>
          {" "}and{" "}
          <a href="/privacy" style={{ color: "rgba(255,255,255,0.45)", textDecoration: "underline" }}>Privacy</a>
        </p>
      </div>
    </div>
  );
}

function SignInForm() {
  const [state, formAction, isPending] = useActionState(signInWithEmail, undefined);

  return (
    <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: "0.65rem", width: "100%" }}>
      <input
        name="email"
        type="email"
        placeholder="Email"
        required
        autoComplete="email"
        className="k-input"
        style={{ background: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.12)", color: "#fff" }}
      />
      <PasswordInput name="password" placeholder="Password" autoComplete="current-password" />
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <Link href="/auth/reset-password" style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.45)", textDecoration: "none" }}>
          Forgot password?
        </Link>
      </div>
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
        {isPending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

function SignUpForm() {
  const [state, formAction, isPending] = useActionState(signUpWithEmail, undefined);

  if (state && "success" in state) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem", textAlign: "center" }}>
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--teal)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.62 3.42 2 2 0 0 1 3.6 1.26h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.96a16 16 0 0 0 6.13 6.13l.96-.96a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z"/>
        </svg>
        <p style={{ fontSize: "0.9rem", color: "rgba(255,255,255,0.80)", margin: 0, lineHeight: 1.6 }}>
          Check your inbox at<br />
          <strong style={{ color: "#fff" }}>{state.success}</strong>
        </p>
        <p style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.42)", margin: 0 }}>
          Click the link in the email to confirm your account.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: "0.65rem", width: "100%" }}>
      <input
        name="email"
        type="email"
        placeholder="Email"
        required
        autoComplete="email"
        className="k-input"
        style={{ background: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.12)", color: "#fff" }}
      />
      <PasswordInput name="password" placeholder="Password (min. 8 characters)" autoComplete="new-password" />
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
        {isPending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.71-1.57 2.68-3.89 2.68-6.62Z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"/>
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"/>
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.47.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"/>
    </svg>
  );
}

function LinkedInMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
    </svg>
  );
}

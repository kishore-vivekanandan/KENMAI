"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);

  async function signInWithGoogle() {
    setError(null);
    setIsRedirecting(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        // Supabase sends the user back to this callback with a code to
        // exchange for a session. The callback defaults to /dashboard, so no
        // query string is needed here — keeping the URL exact makes it match
        // Supabase's redirect allowlist reliably.
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setError(error.message);
      setIsRedirecting(false);
    }
    // On success the browser is redirected to Google, so no further work here.
  }

  return (
    <div className="k-login">
      <div className="k-login-card">
        {/* Logo */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" }}>
          <svg width="40" height="40" viewBox="0 0 28 28" fill="none" aria-hidden>
            <circle cx="10" cy="14" r="8" fill="none" stroke="#14B8A8" strokeWidth="2" opacity="0.9"/>
            <circle cx="18" cy="14" r="8" fill="none" stroke="#14B8A8" strokeWidth="2" opacity="0.55"/>
            <ellipse cx="14" cy="14" rx="3.2" ry="6.5" fill="#14B8A8" opacity="0.22"/>
          </svg>
          <div style={{ textAlign: "center" }}>
            <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "1.4rem", fontWeight: 700, color: "#fff", letterSpacing: "-0.02em", margin: 0 }}>
              Kaenmai
            </p>
            <p style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.42)", margin: "0.25rem 0 0" }}>
              Sign in to reconnect with people from your past
            </p>
          </div>
        </div>

        {/* Google button */}
        <button
          onClick={signInWithGoogle}
          disabled={isRedirecting}
          style={{
            display: "flex", alignItems: "center", justifyContent: "center",
            gap: "0.75rem", width: "100%", height: "48px",
            borderRadius: "999px", background: "#fff", color: "#1a1a1a",
            fontWeight: 600, fontSize: "0.9rem", border: "none", cursor: "pointer",
            transition: "opacity 0.15s", fontFamily: "inherit",
            opacity: isRedirecting ? 0.6 : 1,
          }}
        >
          <GoogleMark />
          {isRedirecting ? "Redirecting…" : "Continue with Google"}
        </button>

        {error && (
          <p role="alert" style={{ fontSize: "0.82rem", color: "#fca5a5", textAlign: "center", margin: 0 }}>
            {error}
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

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.71-1.57 2.68-3.89 2.68-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.47.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"
      />
    </svg>
  );
}

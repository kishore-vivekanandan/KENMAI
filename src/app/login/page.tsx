"use client";

import Image from "next/image";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [redirectingProvider, setRedirectingProvider] = useState<"google" | "linkedin" | null>(null);

  async function signIn(provider: "google" | "linkedin_oidc") {
    setError(null);
    setRedirectingProvider(provider === "linkedin_oidc" ? "linkedin" : "google");

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setError(error.message);
      setRedirectingProvider(null);
    }
  }

  const isRedirecting = redirectingProvider !== null;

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

        {/* Auth buttons */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", width: "100%" }}>
          {/* Google */}
          <button
            onClick={() => signIn("google")}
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
            {redirectingProvider === "google" ? "Redirecting…" : "Continue with Google"}
          </button>

          {/* LinkedIn */}
          <button
            onClick={() => signIn("linkedin_oidc")}
            disabled={isRedirecting}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: "0.75rem", width: "100%", height: "48px",
              borderRadius: "999px", background: "#0A66C2", color: "#fff",
              fontWeight: 600, fontSize: "0.9rem", border: "none", cursor: "pointer",
              transition: "opacity 0.15s", fontFamily: "inherit",
              opacity: isRedirecting ? 0.6 : 1,
            }}
          >
            <LinkedInMark />
            {redirectingProvider === "linkedin" ? "Redirecting…" : "Continue with LinkedIn"}
          </button>
        </div>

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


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
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-zinc-50 px-6 py-24 text-center font-sans dark:bg-black">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Welcome to Kaenmai <span lang="ta" className="text-zinc-500 dark:text-zinc-400">கேண்மை</span>
        </h1>
        <p className="max-w-sm text-zinc-600 dark:text-zinc-400">
          Sign in to reconnect with people from your past.
        </p>
      </div>

      <button
        onClick={signInWithGoogle}
        disabled={isRedirecting}
        className="flex h-12 items-center justify-center gap-3 rounded-full border border-solid border-black/[.08] bg-white px-6 font-medium text-black transition-colors hover:bg-black/[.04] disabled:opacity-60 dark:border-white/[.145] dark:bg-transparent dark:text-zinc-50 dark:hover:bg-[#1a1a1a]"
      >
        <GoogleMark />
        {isRedirecting ? "Redirecting…" : "Continue with Google"}
      </button>

      {error && (
        <p role="alert" className="max-w-sm text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </main>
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

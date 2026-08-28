import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isInvited } from "@/lib/invite";
import { createAuthSession } from "@/lib/auth-session";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as "email" | "recovery" | "signup" | null;

  let next = searchParams.get("next") ?? "/feed";
  if (!next.startsWith("/")) next = "/feed";

  // Password reset links land on update-password — not affected by this change
  if (type === "recovery") next = "/auth/update-password";

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";

  function buildRedirect(path: string) {
    if (isLocalEnv) return NextResponse.redirect(`${origin}${path}`);
    if (forwardedHost) return NextResponse.redirect(`https://${forwardedHost}${path}`);
    return NextResponse.redirect(`${origin}${path}`);
  }

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  // Email verification / signup token
  if (token_hash && type) {
    const { data, error } = await supabase.auth.verifyOtp({ token_hash, type });

    if (error) return buildRedirect("/login?error=invalid_token");

    // For password recovery, redirect straight to update-password page.
    // No Auth.js session needed — user just sets a new password there.
    if (type === "recovery") return buildRedirect(next);

    // For email verification (signup/email change): create an Auth.js session
    // so the user lands on /feed fully authenticated via auth(), not just via
    // the Supabase sb-* cookie which auth() doesn't read.
    const email = data?.user?.email;
    if (email && (await isInvited(email))) {
      const userId = await createAuthSession(email);
      if (userId) return buildRedirect("/feed");
    }

    // Fallback: invited check failed or no email — send to login
    return buildRedirect("/login?error=not_invited");
  }

  // OAuth code exchange via Supabase (not used for Google/LinkedIn — those go
  // through Auth.js at /api/auth/callback/*). Kept for completeness.
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return buildRedirect(next);
  }

  return buildRedirect("/login?error=auth");
}

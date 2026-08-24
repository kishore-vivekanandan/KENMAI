"use server";

import { redirect } from "next/navigation";
import { signOut as authSignOut, signIn as authSignIn } from "@/auth";
import { isInvited } from "@/lib/invite";

export { authSignOut as signOut };

export async function signUpWithEmail(
  _prev: { error: string } | { success: string } | undefined,
  formData: FormData
): Promise<{ error: string } | { success: string }> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  if (!email || !password) return { error: "Email and password are required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  if (!isInvited(email)) {
    return { error: "not_invited" };
  }

  // Use Supabase for email/password signup (handles verification email)
  const { createClient: createSupabaseClient } = await import("@supabase/supabase-js");
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback` },
  });
  if (error) return { error: error.message };
  return { success: email };
}

export async function signInWithEmail(
  _prev: { error: string } | undefined,
  formData: FormData
): Promise<{ error: string } | undefined> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  if (!email || !password) return { error: "Email and password are required." };

  if (!isInvited(email)) {
    return { error: "not_invited" };
  }

  // Sign in via Auth.js Credentials provider — this creates an authjs_sessions
  // row so auth() works correctly on all protected pages.
  // The credentials provider validates against Supabase Auth internally.
  try {
    await authSignIn("credentials", { email, password, redirect: false });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("CredentialsSignin") || msg.includes("Invalid")) {
      return { error: "Incorrect email or password." };
    }
    if (msg.includes("not confirmed") || msg.includes("email_not_confirmed")) {
      return { error: "Your email is not verified yet. Check your inbox for the confirmation link." };
    }
    return { error: "Sign in failed. Please try again." };
  }
  redirect("/feed");
}

export async function requestPasswordReset(
  _prev: { error: string } | { success: string } | undefined,
  formData: FormData
): Promise<{ error: string } | { success: string }> {
  const email = formData.get("email") as string;
  if (!email) return { error: "Email is required." };

  const { createClient: createSupabaseClient } = await import("@supabase/supabase-js");
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
  });
  if (error) return { error: error.message };
  return { success: email };
}

export async function updatePassword(
  _prev: { error: string } | undefined,
  formData: FormData
): Promise<{ error: string } | undefined> {
  const password = formData.get("password") as string;
  const confirm = formData.get("confirm") as string;
  if (!password) return { error: "Password is required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== confirm) return { error: "Passwords do not match." };

  const { createClient: createSupabaseClient } = await import("@supabase/supabase-js");
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/feed");
}

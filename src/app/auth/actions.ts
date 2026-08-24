"use server";

import { redirect } from "next/navigation";
import { signOut as authSignOut, signIn as authSignIn } from "@/auth";
import { isInvited } from "@/lib/invite";

export { authSignOut as signOut };

export async function signUpWithEmail(
  _prev: { error: string } | { success: string } | undefined,
  formData: FormData
): Promise<{ error: string } | { success: string }> {
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const password = formData.get("password") as string;
  if (!email || !password) return { error: "Email and password are required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (!isInvited(email)) return { error: "not_invited" };

  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(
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
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const password = formData.get("password") as string;
  if (!email || !password) return { error: "Email and password are required." };
  if (!isInvited(email)) return { error: "not_invited" };

  try {
    // In a server action, authSignIn always redirects (redirect:false is
    // only for client-side calls). It will redirect to /feed on success,
    // or throw with an error message on failure.
    await authSignIn("email-password", { email, password, redirectTo: "/feed" });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    // NEXT_REDIRECT is a successful redirect — let it propagate
    if (msg.includes("NEXT_REDIRECT")) throw e;
    if (msg.includes("not confirmed") || msg.includes("email_not_confirmed")) {
      return { error: "Your email is not verified yet. Check your inbox for the confirmation link." };
    }
    return { error: "Incorrect email or password." };
  }
  redirect("/feed");
}

export async function requestPasswordReset(
  _prev: { error: string } | { success: string } | undefined,
  formData: FormData
): Promise<{ error: string } | { success: string }> {
  const email = formData.get("email") as string;
  if (!email) return { error: "Email is required." };

  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(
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

  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/feed");
}

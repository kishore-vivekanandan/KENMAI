"use server";

import { redirect } from "next/navigation";
import { signOut as authSignOut } from "@/auth";
import { isInvited } from "@/lib/invite";
import { createAuthSession } from "@/lib/auth-session";
import { createClient } from "@supabase/supabase-js";

export { authSignOut as signOut };
export { revokeAllSessions } from "@/features/sessions/actions";

export async function signUpWithEmail(
  _prev: { error: string } | { success: string } | undefined,
  formData: FormData
): Promise<{ error: string } | { success: string }> {
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const password = formData.get("password") as string;
  if (!email || !password) return { error: "Email and password are required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (!(await isInvited(email))) return { error: "not_invited" };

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
  if (!(await isInvited(email))) return { error: "not_invited" };

  // Validate password against Supabase Auth (source of truth for passwords)
  const anonClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { error: authError } = await anonClient.auth.signInWithPassword({ email, password });
  if (authError) {
    if (authError.message.includes("not confirmed") || authError.message.includes("email_not_confirmed"))
      return { error: "Your email is not verified yet. Check your inbox for the confirmation link." };
    return { error: "Incorrect email or password." };
  }

  const userId = await createAuthSession(email);
  if (!userId) return { error: "Sign in failed. Please try again." };

  redirect("/feed");
}

export async function requestPasswordReset(
  _prev: { error: string } | { success: string } | undefined,
  formData: FormData
): Promise<{ error: string } | { success: string }> {
  const email = formData.get("email") as string;
  if (!email) return { error: "Email is required." };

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

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/feed");
}

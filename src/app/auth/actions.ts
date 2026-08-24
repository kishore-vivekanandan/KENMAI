"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { signOut as authSignOut } from "@/auth";
import { isInvited } from "@/lib/invite";
import { createClient } from "@supabase/supabase-js";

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

  // Step 1: validate password against Supabase Auth (source of truth for passwords)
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

  // Step 2: look up or create the authjs_users row for this email
  const adminClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
  let { data: authUser } = await adminClient
    .from("authjs_users")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (!authUser) {
    const { data: created } = await adminClient
      .from("authjs_users")
      .insert({ email, name: email.split("@")[0] })
      .select("id")
      .single();
    authUser = created;

    // Auto-follow admin for new email users
    const adminId = process.env.KAENMAI_ADMIN_PROFILE_ID;
    if (authUser?.id && adminId && authUser.id !== adminId) {
      await adminClient
        .from("follows")
        .upsert({ follower_id: authUser.id, followee_id: adminId }, { onConflict: "follower_id,followee_id", ignoreDuplicates: true });
    }
  }
  if (!authUser?.id) return { error: "Sign in failed. Please try again." };

  // Step 3: create an authjs_sessions row (30 day expiry — Auth.js default)
  const sessionToken = crypto.randomUUID();
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const { error: sessionError } = await adminClient
    .from("authjs_sessions")
    .insert({ sessionToken, userId: authUser.id, expires: expires.toISOString() });
  if (sessionError) return { error: "Sign in failed. Please try again." };

  // Step 4: set the same cookie Auth.js uses so auth() resolves on all pages.
  // In production Auth.js uses the __Secure- prefix (HTTPS only).
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  const cookieName = isProd ? "__Secure-authjs.session-token" : "authjs.session-token";
  cookieStore.set(cookieName, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires,
    secure: isProd,
  });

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

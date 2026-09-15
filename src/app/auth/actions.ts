"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isInvited } from "@/lib/invite";
import { createAuthSession } from "@/lib/auth-session";
import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/constants";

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

export async function submitRecoveryRequest(
  _prev: { error: string } | { success: string } | undefined,
  formData: FormData
): Promise<{ error: string } | { success: string }> {
  const requestedEmail = (formData.get("requestedEmail") as string)?.trim().toLowerCase();
  const contactEmail = (formData.get("contactEmail") as string)?.trim().toLowerCase();
  const fullName = formData.get("fullName") as string;
  const proofText = formData.get("proofText") as string;

  if (!requestedEmail || !contactEmail || !fullName || !proofText) {
    return { error: "All fields are required." };
  }

  const supabase = createServerClient();

  // Rate limit check based on the requested email to prevent spamming the same account
  const rateLimit = await checkRateLimit(
    supabase,
    RATE_LIMITS.submitRecovery,
    requestedEmail
  );
  if (rateLimit) return rateLimit;

  const { error } = await supabase
    .from("recovery_requests")
    .insert({
      requested_email: requestedEmail,
      contact_email: contactEmail,
      full_name: fullName,
      proof_text: proofText,
      status: "pending",
    })
    .select();

  if (error) return { error: error.message };
  return { success: "Your recovery request has been submitted. An administrator will review it and contact you at your provided email." };
}

export async function submitAppealRequest(
  _prev: { error: string } | { success: string } | undefined,
  formData: FormData
): Promise<{ error: string } | { success: string }> {
  const requesterEmail = (formData.get("requesterEmail") as string)?.trim().toLowerCase();
  const targetType = formData.get("targetType") as string;
  const targetId = formData.get("targetId") as string;
  const reason = formData.get("reason") as string;

  if (!requesterEmail || !targetType || !targetId || !reason) {
    return { error: "All fields are required." };
  }

  // Attribute the appeal to the logged-in user from the SESSION, never a
  // form-supplied id — otherwise a user could file an appeal under someone
  // else's profile_id. A suspended user who can't log in has no session; their
  // appeal is attributed by email only (profile_id stays null), which the admin
  // reconciles during review.
  const session = await auth();
  const profileId = session?.user?.id ?? null;

  const supabase = createServerClient();

  // Rate limit check based on requester email
  const rateLimit = await checkRateLimit(
    supabase,
    RATE_LIMITS.submitAppeal,
    requesterEmail
  );
  if (rateLimit) return rateLimit;

  const { error } = await supabase
    .from("appeals")
    .insert({
      requester_email: requesterEmail,
      target_type: targetType,
      target_id: targetId,
      reason: reason,
      profile_id: profileId,
      status: "pending",
    });

  if (error) return { error: error.message };
  return { success: "Your appeal has been submitted. An administrator will review it and notify you of the decision." };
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

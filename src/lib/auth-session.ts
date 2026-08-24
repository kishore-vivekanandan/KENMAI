import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";

/**
 * Creates an Auth.js database session for the given email and sets the
 * session cookie. Used after any successful authentication (email/password
 * sign-in, email verification) to bridge Supabase Auth → Auth.js sessions.
 *
 * Returns the authjs_users id on success, null on failure.
 */
export async function createAuthSession(email: string): Promise<string | null> {
  const adminClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Find or create the authjs_users row for this email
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
  }

  if (!authUser?.id) return null;

  // Auto-follow admin if not already following — runs for all users on every
  // session creation so late-added users and existing users both get it.
  const adminId = process.env.KAENMAI_ADMIN_PROFILE_ID;
  if (adminId && authUser.id !== adminId) {
    const { data: alreadyFollows } = await adminClient
      .from("follows")
      .select("follower_id")
      .eq("follower_id", authUser.id)
      .eq("followee_id", adminId)
      .maybeSingle();
    if (!alreadyFollows) {
      await adminClient
        .from("follows")
        .insert({ follower_id: authUser.id, followee_id: adminId });
    }
  }

  // Create an authjs_sessions row (30-day expiry — Auth.js default)
  const sessionToken = crypto.randomUUID();
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const { error: sessionError } = await adminClient
    .from("authjs_sessions")
    .insert({ sessionToken, userId: authUser.id, expires: expires.toISOString() });

  if (sessionError) return null;

  // Set the Auth.js session cookie (__Secure- prefix required in production)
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

  return authUser.id;
}

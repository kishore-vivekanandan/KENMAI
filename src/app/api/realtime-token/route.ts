import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

// Mints a short-lived Supabase JWT for the Auth.js user.
// Used by Realtime subscriptions to authenticate postgres_changes.
export async function GET() {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) {
    return NextResponse.json({ token: null }, { status: 401 });
  }

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // Find or create a Supabase auth user for this email
  const { data: { users } } = await admin.auth.admin.listUsers({ perPage: 1000 });
  let supabaseUser = users.find(u => u.email === session.user.email);

  if (!supabaseUser) {
    const { data: created } = await admin.auth.admin.createUser({
      email: session.user.email!,
      email_confirm: true,
      user_metadata: { authjs_id: session.user.id },
    });
    supabaseUser = created.user ?? undefined;
  }

  if (!supabaseUser) return NextResponse.json({ token: null }, { status: 500 });

  // Generate a magic link token and exchange it for a session
  const { data: link } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: session.user.email!,
  });

  if (!link?.properties?.hashed_token) {
    return NextResponse.json({ token: null }, { status: 500 });
  }

  const anonClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: tokenSession } = await anonClient.auth.verifyOtp({
    email: session.user.email!,
    token: link.properties.hashed_token,
    type: "magiclink",
  });

  if (!tokenSession.session?.access_token) {
    return NextResponse.json({ token: null }, { status: 500 });
  }

  return NextResponse.json(
    { token: tokenSession.session.access_token },
    { headers: { "Cache-Control": "private, max-age=3000" } }
  );
}

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Stores a Web Push subscription for the current user's device. The browser
 * creates the PushSubscription (talking to its own push service, never to
 * Supabase) and POSTs it here; we persist it server-side with the service role.
 */
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  try {
    sub = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth_ = sub?.keys?.auth;
  if (!endpoint || !p256dh || !auth_) {
    return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  }

  const supabase = createClient();
  // Upsert on endpoint: re-subscribing the same device updates its keys and
  // owner rather than creating duplicates.
  const { error } = await supabase
    .from("push_subscriptions")
    .upsert(
      {
        profile_id: session.user.id,
        endpoint,
        p256dh,
        auth: auth_,
        user_agent: request.headers.get("user-agent"),
      },
      { onConflict: "endpoint" },
    );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

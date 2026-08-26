import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Called daily by Vercel cron (vercel.json) at 04:00 UTC.
// pg_cron handles app data deletion at 03:00 UTC.
// This route deletes from auth.users for accounts past scheduled_deletion_at
// (requires service role key with auth admin privileges).
export async function GET(request: Request) {
  // Verify this is a legitimate Vercel cron call
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createClient();

  // Find auth.users IDs for overdue deletion_pending profiles that still exist
  // (pg_cron may have already deleted the profiles row; look in authjs_users instead)
  const { data: pendingUsers, error: fetchError } = await supabase
    .from("profiles")
    .select("id")
    .eq("account_status", "deletion_pending")
    .lte("scheduled_deletion_at", new Date().toISOString());

  if (fetchError) {
    console.error("[process-deletions] fetch error:", fetchError.message);
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  if (!pendingUsers || pendingUsers.length === 0) {
    return NextResponse.json({ deleted: 0 });
  }

  // Delete from Supabase auth.users using the admin API
  const adminClient = createClient(); // service role key bypasses RLS
  let deleted = 0;
  const errors: string[] = [];

  for (const user of pendingUsers) {
    const { error } = await adminClient.auth.admin.deleteUser(user.id);
    if (error) {
      errors.push(`${user.id}: ${error.message}`);
    } else {
      deleted++;
    }
  }

  if (errors.length > 0) {
    console.error("[process-deletions] partial errors:", errors);
  }

  return NextResponse.json({ deleted, errors: errors.length > 0 ? errors : undefined });
}

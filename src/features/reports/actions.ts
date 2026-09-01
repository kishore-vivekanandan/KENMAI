"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { RATE_LIMITS } from "@/lib/constants";

export type ReportTarget = { type: "post" | "comment" | "user"; id: string };
export type ReportReason = "spam" | "harassment" | "misinformation" | "inappropriate" | "other";
export type ActionResult = { error: string } | { error: null };

export async function submitReport(
  target: ReportTarget,
  reason: ReportReason,
  details?: string
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const supabase = createClient();

  const limited = await checkRateLimit(supabase, RATE_LIMITS.submitReport, session.user.id);
  if (limited) return limited;

  const { error } = await supabase.from("reports").insert({
    reporter_id: session.user.id,
    target_type: target.type,
    target_id: target.id,
    reason,
    details: details?.trim().slice(0, 500) || null,
  });

  if (error) {
    // Unique violation = already reported
    if (error.code === "23505") return { error: "already_reported" };
    return { error: error.message };
  }
  return { error: null };
}

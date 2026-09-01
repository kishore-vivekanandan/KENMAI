"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logModerationAction, type ModerationAction } from "@/features/admin/moderation-log";

type ReportStatus = "pending" | "reviewed" | "actioned" | "dismissed";

const STATUS_ACTION: Record<Exclude<ReportStatus, "pending">, ModerationAction> = {
  reviewed: "report_reviewed",
  actioned: "report_actioned",
  dismissed: "report_dismissed",
};

function isAdmin(userId: string) {
  return userId === process.env.KAENMAI_ADMIN_PROFILE_ID;
}

export async function updateReportStatus(reportId: string, status: ReportStatus) {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };

  const supabase = createClient();
  const { error } = await supabase
    .from("reports")
    .update({ status })
    .eq("id", reportId);

  if (error) return { error: error.message };

  const action = STATUS_ACTION[status as Exclude<ReportStatus, "pending">];
  if (action) {
    await logModerationAction(supabase, {
      actorId: session.user.id,
      action,
      targetType: "report",
      targetId: reportId,
      reportId,
    });
  }

  revalidatePath("/admin");
  return { error: null };
}

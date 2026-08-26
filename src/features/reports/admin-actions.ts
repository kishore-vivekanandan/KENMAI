"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

type ReportStatus = "pending" | "reviewed" | "actioned" | "dismissed";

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
  revalidatePath("/admin");
  return { error: null };
}

"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function requestAccountDeletion(): Promise<{ error: string } | { error: null }> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const scheduledAt = new Date();
  scheduledAt.setDate(scheduledAt.getDate() + 30);

  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      account_status: "deletion_pending",
      deletion_requested_at: new Date().toISOString(),
      scheduled_deletion_at: scheduledAt.toISOString(),
    })
    .eq("id", session.user.id);

  if (error) return { error: error.message };
  redirect("/account-deletion-pending");
}

export async function cancelAccountDeletion(): Promise<{ error: string } | { error: null }> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      account_status: "active",
      deletion_requested_at: null,
      scheduled_deletion_at: null,
    })
    .eq("id", session.user.id);

  if (error) return { error: error.message };
  redirect("/feed");
}

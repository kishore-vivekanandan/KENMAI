import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Call this in every protected server component after auth() succeeds.
// Redirects deletion_pending users to the pending page.
export async function guardDeletionPending(userId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("profiles")
    .select("account_status")
    .eq("id", userId)
    .single();
  if (data?.account_status === "deletion_pending") {
    redirect("/account-deletion-pending");
  }
}

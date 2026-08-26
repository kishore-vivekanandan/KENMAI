import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Call after auth() + guardDeletionPending() on every protected page.
// Redirects users who haven't verified their age to the onboarding page.
export async function guardAgeVerification(userId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from("profiles")
    .select("age_verified_at")
    .eq("id", userId)
    .single();
  if (!data?.age_verified_at) {
    redirect("/onboarding/age");
  }
}

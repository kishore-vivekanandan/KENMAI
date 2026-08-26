"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function submitAgeVerification(
  birthYear: number,
  birthMonth: number,
  birthDay: number
): Promise<{ error: string } | { error: null }> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  // Validate age >= 18
  const dob = new Date(birthYear, birthMonth - 1, birthDay);
  const today = new Date();
  const age = today.getFullYear() - dob.getFullYear()
    - (today < new Date(today.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);

  if (isNaN(dob.getTime())) return { error: "Invalid date." };
  if (age < 18) return { error: "under_18" };
  if (age > 120) return { error: "Invalid date." };

  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      date_of_birth: `${birthYear}-${String(birthMonth).padStart(2, "0")}-${String(birthDay).padStart(2, "0")}`,
      age_verified_at: new Date().toISOString(),
    })
    .eq("id", session.user.id);

  if (error) return { error: error.message };
  redirect("/feed");
}

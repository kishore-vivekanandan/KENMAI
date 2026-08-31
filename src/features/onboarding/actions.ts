"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function confirmAge(): Promise<{ error: string } | { error: null }> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ age_verified_at: new Date().toISOString() })
    .eq("id", session.user.id);

  if (error) return { error: error.message };
  redirect("/feed");
}

/** Marks the welcome step seen ("I'll do this later"), so it isn't shown again. */
export async function markOnboarded(): Promise<{ error: string } | { error: null }> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ onboarded_at: new Date().toISOString() })
    .eq("id", session.user.id);

  if (error) return { error: error.message };
  redirect("/feed");
}

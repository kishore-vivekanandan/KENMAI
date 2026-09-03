"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function updatePresenceEnabled(
  enabled: boolean
): Promise<{ error: string } | { error: null }> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ presence_enabled: enabled })
    .eq("id", session.user.id);

  if (error) return { error: error.message };
  revalidatePath("/profile");
  revalidatePath(`/people/${session.user.id}`);
  return { error: null };
}

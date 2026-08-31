"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { NotificationCategory } from "@/lib/notification-prefs";
import { PREF_COLUMN } from "@/lib/notification-prefs";

/** Toggles one notification preference category on/off for the current user. */
export async function updateNotificationPref(
  category: NotificationCategory,
  enabled: boolean,
): Promise<{ error: string } | { error: null }> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const column = PREF_COLUMN[category];
  if (!column) return { error: "Unknown preference." };

  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ [column]: enabled })
    .eq("id", session.user.id);

  if (error) return { error: error.message };
  revalidatePath("/profile");
  return { error: null };
}

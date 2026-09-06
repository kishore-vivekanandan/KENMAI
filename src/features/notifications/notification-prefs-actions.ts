"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { NotificationCategory } from "@/lib/notification-prefs";
import { PREF_COLUMN } from "@/lib/notification-prefs";
import type { Database } from "@/lib/database.types";

type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];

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
  // `column` is one of the three boolean pref columns (from PREF_COLUMN, typed as
  // string), so the computed-key payload needs a cast to the row's Update type.
  const payload = { [column]: enabled } as ProfileUpdate;
  const { error } = await supabase
    .from("profiles")
    .update(payload)
    .eq("id", session.user.id);

  if (error) return { error: error.message };
  revalidatePath("/profile");
  return { error: null };
}

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error: string } | { error: null };

/**
 * Updates the current user's editable profile fields. Blank inputs are stored
 * as null so the UI can distinguish "not set" from an empty string.
 */
export async function updateProfile(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in." };

  const clean = (v: FormDataEntryValue | null) => {
    const s = typeof v === "string" ? v.trim() : "";
    return s.length > 0 ? s : null;
  };

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: clean(formData.get("display_name")),
      headline: clean(formData.get("headline")),
      location: clean(formData.get("location")),
      bio: clean(formData.get("bio")),
    })
    .eq("id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/profile");
  return { error: null };
}

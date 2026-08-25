"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";
import type { AvailabilityKind } from "@/lib/types/vattam";

export type ActionResult = { error: string } | { error: null };

export async function joinVattam(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const vattamId = String(formData.get("vattam_id") ?? "").trim();
  if (!vattamId) return { error: "Missing vattam." };

  const slug = String(formData.get("vattam_slug") ?? "").trim();

  const rawHelp = String(formData.get("can_help_with") ?? "").trim();
  const can_help_with = rawHelp
    ? rawHelp.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const VALID: AvailabilityKind[] = ["questions", "mentorship", "coffee_chat"];
  const availability = VALID.filter(
    (k) => formData.get(`availability_${k}`) === "on"
  );

  const want_to_learn = String(formData.get("want_to_learn") ?? "").trim();
  const here_to_learn = want_to_learn.length > 0;

  const supabase = createClient();
  const { error } = await supabase.from("vattam_members").upsert(
    {
      profile_id: session.user.id,
      vattam_id: vattamId,
      can_help_with,
      availability,
      want_to_learn,
      here_to_learn,
      joined_at: new Date().toISOString(),
    },
    { onConflict: "profile_id,vattam_id" }
  );
  if (error) return { error: error.message };

  revalidatePath("/discovery");
  if (slug) revalidatePath(`/discovery/${slug}`);
  return { error: null };
}

export async function leaveVattam(
  vattamId: string,
  slug: string
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const supabase = createClient();
  const { error } = await supabase
    .from("vattam_members")
    .delete()
    .eq("vattam_id", vattamId)
    .eq("profile_id", session.user.id);
  if (error) return { error: error.message };

  revalidatePath("/discovery");
  if (slug) revalidatePath(`/discovery/${slug}`);
  return { error: null };
}

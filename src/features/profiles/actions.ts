"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";

export type ActionResult = { error: string } | { error: null };

export async function updateProfileSkills(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const supabase = createClient();
  const rawSkills    = String(formData.get("skills")    ?? "").trim();
  const rawInterests = String(formData.get("interests") ?? "").trim();

  const skills    = rawSkills    ? rawSkills.split(",").map((s) => s.trim()).filter(Boolean)    : [];
  const interests = rawInterests ? rawInterests.split(",").map((s) => s.trim()).filter(Boolean) : [];

  const { error } = await supabase.from("profile_skills").upsert({
    profile_id: session.user.id,
    skills,
    interests,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: error.message };

  revalidatePath("/profile");
  return { error: null };
}

export async function updateProfile(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const supabase = createClient();
  const displayName = String(formData.get("display_name") ?? "").trim() || null;
  const headline = String(formData.get("headline") ?? "").trim() || null;
  const location = String(formData.get("location") ?? "").trim() || null;
  const bio = String(formData.get("bio") ?? "").trim() || null;

  const { error } = await supabase.from("profiles").upsert({
    id: session.user.id, display_name: displayName, headline, location, bio, updated_at: new Date().toISOString(),
  });
  if (error) return { error: error.message };

  revalidatePath("/profile");
  return { error: null };
}

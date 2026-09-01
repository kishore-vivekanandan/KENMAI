"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logModerationAction } from "@/features/admin/moderation-log";

function isAdmin(userId: string) {
  return userId === process.env.KAENMAI_ADMIN_PROFILE_ID;
}

// "Looks like an email" — enough to catch typos; not full RFC validation.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type InviteRow = { id: string; email: string; created_at: string };

/** Adds an email to the invite allowlist. Idempotent — re-adding is a no-op. */
export async function addInvite(email: string): Promise<{ error: string | null }> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };

  const normalized = (email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(normalized)) return { error: "Enter a valid email address." };

  const supabase = createClient();
  const { error } = await supabase
    .from("invites")
    .upsert(
      { email: normalized, added_by: session.user.id },
      { onConflict: "email", ignoreDuplicates: true },
    );

  if (error) return { error: error.message };

  await logModerationAction(supabase, {
    actorId: session.user.id,
    action: "invite_added",
    targetType: "invite",
    targetId: normalized,
  });

  revalidatePath("/admin");
  return { error: null };
}

/** Removes an email from the allowlist. Removing a non-existent email is a no-op. */
export async function removeInvite(email: string): Promise<{ error: string | null }> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };

  const normalized = (email ?? "").trim().toLowerCase();
  const supabase = createClient();
  const { error } = await supabase.from("invites").delete().eq("email", normalized);

  if (error) return { error: error.message };

  await logModerationAction(supabase, {
    actorId: session.user.id,
    action: "invite_removed",
    targetType: "invite",
    targetId: normalized,
  });

  revalidatePath("/admin");
  return { error: null };
}

/** Lists the allowlist, newest first. Admin only. */
export async function listInvites(): Promise<InviteRow[]> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return [];

  const supabase = createClient();
  const { data } = await supabase
    .from("invites")
    .select("id, email, created_at")
    .order("created_at", { ascending: false });

  return (data ?? []) as InviteRow[];
}

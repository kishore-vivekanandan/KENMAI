"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";

export type ActionResult = { error: string } | { error: null };

export async function markAllRead(): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };
  const supabase = createClient();
  const { error } = await supabase.rpc("mark_notifications_read", { p_user_id: session.user.id });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { error: null };
}

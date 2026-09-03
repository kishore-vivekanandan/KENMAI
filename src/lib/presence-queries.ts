import { createClient } from "@/lib/supabase/server";

/**
 * The viewer's own presence_enabled flag — needed on every surface that shows
 * presence, because the rule is reciprocal (a viewer who disabled presence sees
 * no one's status). Defaults to true if the row/column is missing.
 */
export async function getViewerPresenceEnabled(userId: string): Promise<boolean> {
  const supabase = createClient();
  const { data } = await supabase
    .from("profiles")
    .select("presence_enabled")
    .eq("id", userId)
    .maybeSingle();
  return (data?.presence_enabled ?? true) as boolean;
}

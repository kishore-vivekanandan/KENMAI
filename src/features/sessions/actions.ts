import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Get all active sessions for a user
 * @param userId - The user ID to fetch sessions for
 * @returns Array of session objects
 */
export async function getUserSessions(userId: string) {
  "use server";
  const supabase = createClient();
  const { data, error } = await supabase
    .from("authjs_sessions")
    .select("*")
    .eq("userId", userId)
    .order("createdAt", { ascending: false });
  if (error) throw error;
  return data;
}

/**
 * Revoke all sessions except the current one
 * @param userId - The user ID whose sessions to revoke
 * @param sessionToken - The session token of the current session to preserve
 * @returns Success status
 */
export async function revokeAllSessions(userId: string, sessionToken: string) {
  "use server";
  const supabase = createClient();
  
  // First, verify the requesting session belongs to this user
  const currentSession = await auth();
  if (currentSession?.user?.id !== userId) {
    throw new Error("Unauthorized");
  }
  
  // Delete all sessions except the current one
  const { error } = await supabase
    .from("authjs_sessions")
    .delete()
    .eq("userId", userId)
    .neq("sessionToken", sessionToken);
  
  if (error) throw error;
  return { success: true };
}

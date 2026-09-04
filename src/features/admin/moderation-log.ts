import type { createClient } from "@/lib/supabase/server";

type SupabaseServer = ReturnType<typeof createClient>;

export type ModerationAction =
  | "report_reviewed"
  | "report_actioned"
  | "report_dismissed"
  | "post_removed"
  | "comment_removed"
  | "post_restored"
  | "comment_restored"
  | "user_suspended"
  | "user_unsuspended"
  | "invite_added"
  | "invite_removed"
  | "affiliation_seeded"
  | "affiliation_unseeded";

export type ModerationTargetType = "post" | "comment" | "user" | "report" | "invite" | "affiliation";

export type ModerationLogEntry = {
  actorId: string;
  action: ModerationAction;
  targetType: ModerationTargetType;
  targetId: string;
  reportId?: string | null;
  detail?: string | null;
};

/**
 * Record a moderator action in the audit log. Best-effort and fail-open: a
 * logging failure must never roll back the moderation action it describes
 * (recover quietly internally — same discipline as the rate-limit helper).
 * Call this last, after the action's own mutation has succeeded.
 */
export async function logModerationAction(
  supabase: SupabaseServer,
  entry: ModerationLogEntry,
): Promise<void> {
  try {
    await supabase.from("moderation_actions").insert({
      actor_id: entry.actorId,
      action: entry.action,
      target_type: entry.targetType,
      target_id: entry.targetId,
      report_id: entry.reportId ?? null,
      detail: entry.detail ?? null,
    });
  } catch {
    // Swallowed by design — see the doc comment above.
  }
}

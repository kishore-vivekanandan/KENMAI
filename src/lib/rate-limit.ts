import type { createClient } from "@/lib/supabase/server";
import type { RateLimitConfig } from "@/lib/constants";

type SupabaseServer = ReturnType<typeof createClient>;

/** Human-readable window for the user-facing message. */
function humanWindow(windowSeconds: number): string {
  if (windowSeconds >= 86400) return "per day";
  if (windowSeconds >= 3600) return "per hour";
  if (windowSeconds >= 60) return "per minute";
  return `every ${windowSeconds}s`;
}

/**
 * Per-user, per-action rate limit by counting the caller's own recent rows in a
 * sliding window — no separate rate-limits table (every content table already
 * has `created_at` and is indexed on its owner column). Call at the top of a
 * server action, before the insert; a non-null return is the ActionResult to
 * hand straight back to the caller.
 *
 * Fails OPEN: if the count query errors, the action proceeds. A rate meter must
 * not turn an internal DB blip into user-visible "can't post" — flooding needs
 * many successful checks, so one leaked check is harmless.
 *
 * Returns `null` when the action is allowed.
 */
export async function checkRateLimit(
  supabase: SupabaseServer,
  cfg: RateLimitConfig,
  userId: string,
): Promise<{ error: string } | null> {
  const sinceIso = new Date(Date.now() - cfg.windowSeconds * 1000).toISOString();

  const { count, error } = await supabase
    .from(cfg.table)
    .select("id", { count: "exact", head: true })
    .eq(cfg.ownerColumn, userId)
    .gte("created_at", sinceIso);

  if (error) return null;

  if ((count ?? 0) >= cfg.max) {
    return {
      error: `You're doing that too fast — up to ${cfg.max} ${cfg.label} ${humanWindow(
        cfg.windowSeconds,
      )}. Try again shortly.`,
    };
  }

  return null;
}

export { humanWindow };

"use server";

import { auth } from "@/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logModerationAction } from "@/features/admin/moderation-log";

type ActionResult = { error: string } | { error: null };

function isAdmin(userId: string) {
  return userId === process.env.KAENMAI_ADMIN_PROFILE_ID;
}

/**
 * Seed a member as a verified root for one organization: mark their affiliation
 * to that org T1 and grant `can_vouch`. This is the bootstrap that gives a
 * cluster its first anchored vouchers — every organic vouch must trace back to
 * a seeded root (plan section 3.4 / 3.3). Admin-only; audit-logged.
 *
 * `can_vouch` is per-profile (not per-affiliation): a seeded root can vouch
 * within any org it shares, which is fine — the anchor is about *who* confers
 * trust, and a hand-picked root is trusted broadly by definition.
 */
export async function seedVerifiedRoot(
  profileId: string,
  organizationId: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };

  const supabase = createClient();

  // The member must actually claim this affiliation — we verify a real claim,
  // we don't invent one.
  const { data: affiliation, error: lookupError } = await supabase
    .from("affiliations")
    .select("id")
    .eq("profile_id", profileId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (lookupError) return { error: lookupError.message };
  if (!affiliation) {
    return { error: "That member has no affiliation to this organization to seed." };
  }

  const { error: tierError } = await supabase
    .from("affiliations")
    .update({ verification_tier: "T1" })
    .eq("id", affiliation.id);
  if (tierError) return { error: tierError.message };

  const { error: vouchError } = await supabase
    .from("profiles")
    .update({ can_vouch: true })
    .eq("id", profileId);
  if (vouchError) return { error: vouchError.message };

  await logModerationAction(supabase, {
    actorId: session.user.id,
    action: "affiliation_seeded",
    targetType: "affiliation",
    targetId: affiliation.id,
    detail: `profile ${profileId} @ org ${organizationId}`,
  });

  revalidatePath("/admin");
  revalidatePath(`/people/${profileId}`);
  return { error: null };
}

/**
 * Reverse a seeding: demote the affiliation to T0 and revoke `can_vouch`.
 * Note this revokes the profile-wide capability — use only to undo a mistaken
 * seed, not to punish (that's suspension). Reversible bootstrap, mirroring the
 * reversible-removal moderation stance.
 */
export async function unseedVerifiedRoot(
  profileId: string,
  organizationId: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user || !isAdmin(session.user.id)) return { error: "Unauthorized" };

  const supabase = createClient();

  const { data: affiliation, error: lookupError } = await supabase
    .from("affiliations")
    .select("id")
    .eq("profile_id", profileId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (lookupError) return { error: lookupError.message };
  if (!affiliation) return { error: "No affiliation to unseed." };

  const { error: tierError } = await supabase
    .from("affiliations")
    .update({ verification_tier: "T0" })
    .eq("id", affiliation.id);
  if (tierError) return { error: tierError.message };

  const { error: vouchError } = await supabase
    .from("profiles")
    .update({ can_vouch: false })
    .eq("id", profileId);
  if (vouchError) return { error: vouchError.message };

  await logModerationAction(supabase, {
    actorId: session.user.id,
    action: "affiliation_unseeded",
    targetType: "affiliation",
    targetId: affiliation.id,
    detail: `profile ${profileId} @ org ${organizationId}`,
  });

  revalidatePath("/admin");
  revalidatePath(`/people/${profileId}`);
  return { error: null };
}

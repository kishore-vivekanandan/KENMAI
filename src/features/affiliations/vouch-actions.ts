"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";
import { AFFILIATION_TRUST, RATE_LIMITS } from "@/lib/constants";
import { checkRateLimit } from "@/lib/rate-limit";

export type ActionResult = { error: string } | { error: null };

async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

/**
 * Vouch that an affiliation claim is real. The heart of "grade, don't gate"
 * (docs/affiliation-trust-plan.md).
 *
 * Rules:
 * - The caller must share the same organization as the claim (no time-period
 *   overlap required — plan section 3.2). Same-org is enough.
 * - The vouch is recorded for *everyone* who qualifies (UX is identical), but
 *   only *counts* toward promotion if the caller can_vouch — the anchor that
 *   keeps trust traceable to an admin-seeded root (section 3.3). An unanchored
 *   tap is stored with counts=false and silently ignored (no feedback, so a
 *   forger can't learn they're de-weighted).
 * - On reaching N=2 *counted* vouches, the affiliation is promoted T0 -> T1 and
 *   the subject inherits can_vouch — because its T1 came via anchored vouches,
 *   its trust is root-traceable (inheritance rides the vouch — section 4.2).
 * - Idempotent per (voucher, affiliation) via the unique constraint; re-tapping
 *   is a no-op.
 */
export async function vouchForAffiliation(affiliationId: string): Promise<ActionResult> {
  const uid = await currentUserId();
  if (!uid) return { error: "You must be signed in." };

  const supabase = createClient();

  const limited = await checkRateLimit(supabase, RATE_LIMITS.vouch, uid);
  if (limited) return limited;

  // Load the claim: who owns it, which org, current tier.
  const { data: subject, error: subjectError } = await supabase
    .from("affiliations")
    .select("id, profile_id, organization_id, verification_tier")
    .eq("id", affiliationId)
    .maybeSingle();
  if (subjectError) return { error: subjectError.message };
  if (!subject) return { error: "That affiliation no longer exists." };
  if (subject.profile_id === uid) return { error: "You can't vouch for your own affiliation." };

  // The caller must actually share this organization — we confirm a shared
  // past, not vouch for a stranger's claim.
  const { data: mine, error: mineError } = await supabase
    .from("affiliations")
    .select("id")
    .eq("profile_id", uid)
    .eq("organization_id", subject.organization_id)
    .maybeSingle();
  if (mineError) return { error: mineError.message };
  if (!mine) return { error: "You can only confirm an organization you share." };

  // Does the caller's vouch count? Frozen from their can_vouch at insert time.
  const { data: voucher } = await supabase
    .from("profiles")
    .select("can_vouch")
    .eq("id", uid)
    .maybeSingle();
  const counts = voucher?.can_vouch === true;

  // Record the vouch. The unique (voucher, subject) constraint makes re-tapping
  // idempotent — a duplicate is a no-op success, not an error.
  const { error: insertError } = await supabase.from("vouches").insert({
    voucher_id: uid,
    subject_affiliation_id: subject.id,
    organization_id: subject.organization_id,
    counts,
  });
  if (insertError) {
    if (insertError.code === "23505") return { error: null }; // already vouched
    return { error: insertError.message };
  }

  // Notify the subject — a warm "someone remembers you" signal (section 4.4).
  await supabase.from("notifications").insert({
    recipient_id: subject.profile_id,
    actor_id: uid,
    type: "affiliation_vouched",
    entity_id: subject.id,
    entity_type: null,
  });

  // Promotion: if this claim now has >= N counted vouches and is still T0,
  // promote it and let the subject inherit can_vouch (root-traceable).
  if (subject.verification_tier === "T0") {
    await maybePromote(supabase, subject.id, subject.profile_id);
  }

  revalidatePath(`/people/${subject.profile_id}`);
  revalidatePath("/connections");
  return { error: null };
}

/**
 * Promote an affiliation to T1 once it has enough counted vouches, and grant the
 * subject can_vouch. Separate so the count/threshold logic is testable and the
 * happy path in vouchForAffiliation stays linear.
 */
async function maybePromote(
  supabase: ReturnType<typeof createClient>,
  affiliationId: string,
  subjectProfileId: string,
): Promise<void> {
  const { count } = await supabase
    .from("vouches")
    .select("id", { count: "exact", head: true })
    .eq("subject_affiliation_id", affiliationId)
    .eq("counts", true);

  if ((count ?? 0) < AFFILIATION_TRUST.VOUCHES_FOR_T1) return;

  await supabase
    .from("affiliations")
    .update({ verification_tier: "T1" })
    .eq("id", affiliationId);

  // Inheritance: the subject's T1 came via anchored vouches, so its trust is
  // root-traceable — it may now confer trust on others (section 4.2).
  await supabase
    .from("profiles")
    .update({ can_vouch: true })
    .eq("id", subjectProfileId);
}

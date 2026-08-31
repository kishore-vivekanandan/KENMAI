"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";
import { ORGANIZATION_KINDS, type OrganizationKind } from "@/lib/types/affiliations";

export type ActionResult = { error: string } | { error: null };

function isKind(value: string): value is OrganizationKind {
  return (ORGANIZATION_KINDS as readonly string[]).includes(value);
}

const NETWORK_NOTIFY_CAP = 50;

/**
 * Network-effect signal: when a user first affiliates with an org, notify
 * existing active members of that org that "someone you share an affiliation
 * with just joined." Fires only on the FIRST affiliation to the org (dedup) so
 * editing/re-adding never re-spams. Best-effort — never blocks the add.
 */
async function notifyCoAffiliates(
  supabase: ReturnType<typeof createClient>,
  joinerId: string,
  organizationId: string,
) {
  const { data: peers } = await supabase
    .from("affiliations")
    .select("profile_id, profiles!inner(account_status)")
    .eq("organization_id", organizationId)
    .neq("profile_id", joinerId)
    .limit(500);

  const recipients = [
    ...new Set(
      (peers ?? [])
        .filter((p) => (p.profiles as unknown as { account_status: string } | null)?.account_status === "active")
        .map((p) => p.profile_id as string),
    ),
  ].slice(0, NETWORK_NOTIFY_CAP);

  if (recipients.length === 0) return;
  await supabase.from("notifications").insert(
    recipients.map((recipientId) => ({
      recipient_id: recipientId,
      actor_id: joinerId,
      type: "affiliation_joined",
    })),
  );
}

export async function addAffiliation(_prev: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };

  const supabase = createClient();
  const name = String(formData.get("org_name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "");
  const role = String(formData.get("role") ?? "").trim() || null;
  const startedOn = String(formData.get("started_on") ?? "").trim() || null;
  const isCurrent = formData.get("is_current") === "on";
  const endedOn = isCurrent ? null : String(formData.get("ended_on") ?? "").trim() || null;

  // Coerce YYYY-MM to YYYY-MM-01 — type="month" inputs return YYYY-MM but
  // Postgres date columns require a full YYYY-MM-DD value.
  const toDate = (v: string | null) => v ? (v.length === 7 ? `${v}-01` : v) : null;
  const startedOnDate = toDate(startedOn);
  const endedOnDate = toDate(endedOn);

  if (!name) return { error: "Organization name is required." };
  if (!isKind(kind)) return { error: "Please choose an organization type." };
  if (startedOn && endedOn && endedOn < startedOn) return { error: "End date can't be before the start date." };

  const { data: orgId, error: rpcError } = await supabase.rpc("find_or_create_organization", { p_name: name, p_kind: kind });
  if (rpcError) return { error: rpcError.message };

  // Is this the user's first affiliation to this org? (Determines whether to
  // fire the network-effect notification — only on first, to avoid re-spam.)
  const { count: existingCount } = await supabase
    .from("affiliations")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", session.user.id)
    .eq("organization_id", orgId);

  const { error: insertError } = await supabase.from("affiliations").insert({
    profile_id: session.user.id, organization_id: orgId, role, started_on: startedOnDate, ended_on: endedOnDate,
  });
  if (insertError) return { error: insertError.message };

  if ((existingCount ?? 0) === 0) {
    await notifyCoAffiliates(supabase, session.user.id, orgId as string);
  }

  revalidatePath("/profile");
  return { error: null };
}

export async function removeAffiliation(id: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) return { error: "You must be signed in." };
  const supabase = createClient();
  const { error } = await supabase.from("affiliations").delete().eq("id", id).eq("profile_id", session.user.id);
  if (error) return { error: error.message };
  revalidatePath("/profile");
  return { error: null };
}

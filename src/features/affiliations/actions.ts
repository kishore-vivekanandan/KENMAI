"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  ORGANIZATION_KINDS,
  type OrganizationKind,
} from "@/lib/types/affiliations";

export type ActionResult = { error: string } | { error: null };

function isKind(value: string): value is OrganizationKind {
  return (ORGANIZATION_KINDS as readonly string[]).includes(value);
}

/**
 * Adds an affiliation for the current user. The organization is resolved (or
 * created) through find_or_create_organization so everyone who enters the same
 * name maps to one canonical row — the basis for computing shared pasts.
 */
export async function addAffiliation(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be signed in." };

  const name = String(formData.get("org_name") ?? "").trim();
  const kind = String(formData.get("kind") ?? "");
  const role = String(formData.get("role") ?? "").trim() || null;
  const startedOn = String(formData.get("started_on") ?? "").trim() || null;
  const isCurrent = formData.get("is_current") === "on";
  const endedOn = isCurrent
    ? null
    : String(formData.get("ended_on") ?? "").trim() || null;

  if (!name) return { error: "Organization name is required." };
  if (!isKind(kind)) return { error: "Please choose an organization type." };
  if (startedOn && endedOn && endedOn < startedOn) {
    return { error: "End date can't be before the start date." };
  }

  const { data: orgId, error: rpcError } = await supabase.rpc(
    "find_or_create_organization",
    { p_name: name, p_kind: kind },
  );
  if (rpcError) return { error: rpcError.message };

  const { error: insertError } = await supabase.from("affiliations").insert({
    profile_id: user.id,
    organization_id: orgId,
    role,
    started_on: startedOn,
    ended_on: endedOn,
  });
  if (insertError) return { error: insertError.message };

  revalidatePath("/profile");
  return { error: null };
}

/** Removes one of the current user's affiliations. RLS enforces ownership. */
export async function removeAffiliation(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("affiliations").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/profile");
  return { error: null };
}

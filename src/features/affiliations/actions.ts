"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { auth } from "@/auth";
import { ORGANIZATION_KINDS, type OrganizationKind } from "@/lib/types/affiliations";

export type ActionResult = { error: string } | { error: null };

function isKind(value: string): value is OrganizationKind {
  return (ORGANIZATION_KINDS as readonly string[]).includes(value);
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

  const { error: insertError } = await supabase.from("affiliations").insert({
    profile_id: session.user.id, organization_id: orgId, role, started_on: startedOnDate, ended_on: endedOnDate,
  });
  if (insertError) return { error: insertError.message };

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

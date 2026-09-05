"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type Vattam = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  emoji: string | null;
  topics: string[];
  disclaimer: string | null;
  created_at: string;
};

export type CreateVattamInput = Omit<Vattam, "id" | "created_at">;
export type UpdateVattamInput = Partial<CreateVattamInput>;

export async function getVattams(): Promise<Vattam[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("vattams")
    .select("*")
    .order("name", { ascending: true });

  if (error) {
    console.error("fetchVattams error:", error);
    throw new Error("Failed to fetch Vattams");
  }

  return data as Vattam[];
}

export async function createVattam(data: CreateVattamInput) {
  const supabase = createClient();
  const { error } = await supabase.from("vattams").insert([data]);

  if (error) {
    console.error("createVattam error:", error);
    throw new Error(`Failed to create Vattam: ${error.message}`);
  }

  revalidatePath("/admin/vattams");
  return { success: true };
}

export async function updateVattam(id: string, data: UpdateVattamInput) {
  const supabase = createClient();
  const { error } = await supabase
    .from("vattams")
    .update(data)
    .eq("id", id);

  if (error) {
    console.error("updateVattam error:", error);
    throw new Error(`Failed to update Vattam: ${error.message}`);
  }

  revalidatePath("/admin/vattams");
  return { success: true };
}

export async function deleteVattam(id: string) {
  const supabase = createClient();
  const { error } = await supabase.from("vattams").delete().eq("id", id);

  if (error) {
    console.error("deleteVattam error:", error);
    throw new Error(`Failed to delete Vattam: ${error.message}`);
  }

  revalidatePath("/admin/vattams");
  return { success: true };
}

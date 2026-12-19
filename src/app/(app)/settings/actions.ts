"use server";
import { revalidatePath } from "next/cache";
import { isBaseId } from "@/lib/bases";
import { requireAI } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function updateBase(base: string) {
  if (!isBaseId(base)) return { error: "Unknown base" };
  const { ai } = await requireAI();
  const supabase = await createClient();
  const { error } = await supabase.from("ais").update({ base }).eq("id", ai.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}

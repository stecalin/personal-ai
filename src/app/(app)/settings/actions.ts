"use server";
import { revalidatePath } from "next/cache";
import { accentLevel, avatarLevel, backgroundLevel, isAccentId, isAvatar, isBackgroundId } from "@/lib/avatars";
import { isBaseId } from "@/lib/bases";
import { requireAI } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

async function patchAI(patch: Record<string, string>) {
  const { ai } = await requireAI();
  const supabase = await createClient();
  const { error } = await supabase.from("ais").update(patch).eq("id", ai.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}

export async function updateBase(base: string) {
  if (!isBaseId(base)) return { error: "Unknown base" };
  return patchAI({ base });
}

export async function updateAppearance(v: { avatar: string; color: string; bg: string; name: string }) {
  if (!isAvatar(v.avatar) || !isAccentId(v.color) || !isBackgroundId(v.bg)) return { error: "Invalid appearance" };
  const { ai } = await requireAI();
  const need = Math.max(avatarLevel(v.avatar), accentLevel(v.color), backgroundLevel(v.bg));
  if (need > ai.level) return { error: `That look unlocks at Level ${need}` };
  const name = v.name.trim().slice(0, 40);
  if (!name) return { error: "Name can't be empty" };
  return patchAI({ avatar: v.avatar, color: v.color, theme_bg: v.bg, name });
}

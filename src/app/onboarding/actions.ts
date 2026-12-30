"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { accentLevel, avatarLevel, backgroundLevel, isAccentId, isAvatar, isBackgroundId } from "@/lib/avatars";
import { isBaseId } from "@/lib/bases";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";

export type OnboardState = { error?: string };

const schema = z.object({
  name: z.string().trim().min(1, "Give your AI a name").max(40),
  base: z.string().refine(isBaseId, "Pick a base"),
  avatar: z.string().refine(isAvatar, "Pick an avatar"),
  color: z.string().refine(isAccentId, "Pick an accent"),
  bg: z.string().refine(isBackgroundId, "Pick a background"),
  consent: z.literal("on", { error: "Please confirm the consent statement" }),
});

export async function createAI(_: OnboardState, form: FormData): Promise<OnboardState> {
  const user = await requireUser();
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, base, avatar, color, bg } = parsed.data;
  if (Math.max(avatarLevel(avatar), accentLevel(color as never), backgroundLevel(bg as never)) > 1) return { error: "That look unlocks later. Keep leveling up!" };
  const supabase = await createClient();
  const { data: ai, error } = await supabase
    .from("ais")
    .insert({ user_id: user.id, name, base, avatar, color, theme_bg: bg, consent_at: new Date().toISOString() })
    .select("id")
    .single();
  if (error) return { error: error.code === "23505" ? "You already have an AI." : error.message };
  await supabase.from("growth_events").insert({ ai_id: ai.id, type: "born", title: `${name} was born 🎉` });
  redirect("/dashboard");
}

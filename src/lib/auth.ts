import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface AI {
  id: string;
  name: string;
  base: "regular" | "math" | "science" | "english";
  avatar: string;
  color: string;
  theme_bg: string;
  level: number;
  xp: number;
  consent_at: string;
}

/** Verified current user (validates the JWT with Supabase). Cached per request. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export const getAI = cache(async (): Promise<AI | null> => {
  const supabase = await createClient();
  const { data } = await supabase.from("ais").select("id,name,base,avatar,color,theme_bg,level,xp,consent_at").maybeSingle();
  return data as AI | null;
});

/** Signed-in user who has finished onboarding. */
export async function requireAI() {
  const user = await requireUser();
  const ai = await getAI();
  if (!ai) redirect("/onboarding");
  return { user, ai };
}

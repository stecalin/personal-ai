import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { levelForXp } from "@/lib/growth";

/** Adds XP with the service-role client (users can't write xp), emitting a level-up event. */
export async function awardXp(admin: SupabaseClient, userId: string, aiId: string, delta: number) {
  if (delta <= 0) return;
  const { data: ai } = await admin.from("ais").select("xp,level,name").eq("id", aiId).eq("user_id", userId).single();
  if (!ai) return;
  const xp = ai.xp + Math.round(delta);
  const { level, name } = levelForXp(xp);
  await admin.from("ais").update({ xp, level }).eq("id", aiId).eq("user_id", userId);
  if (level > ai.level) {
    await admin.from("growth_events").insert({
      user_id: userId, ai_id: aiId, type: "level_up", title: `${ai.name} reached Level ${level}: ${name}!`, detail: { level },
    });
  }
}

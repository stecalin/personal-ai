import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { unlocksAt } from "@/lib/avatars";
import { LEVELS, levelForXp } from "@/lib/growth";

/** Adds XP atomically with the service-role client (users can't write xp), emitting a level-up event. */
export async function awardXp(admin: SupabaseClient, userId: string, aiId: string, delta: number) {
  if (delta <= 0) return;
  const { data, error } = await admin.rpc("award_xp", {
    target_ai: aiId, target_user: userId, delta: Math.round(delta), levels: LEVELS.map((l) => l.xp),
  });
  const row = (data as { old_level: number; new_level: number; new_xp: number }[] | null)?.[0];
  if (error || !row) { if (error) console.error("[xp]", error.message); return; }
  if (row.new_level > row.old_level) {
    const { data: ai } = await admin.from("ais").select("name").eq("id", aiId).single();
    const unlocks = Array.from({ length: row.new_level - row.old_level }, (_, i) => unlocksAt(row.old_level + 1 + i)).flat();
    await admin.from("growth_events").insert({
      user_id: userId, ai_id: aiId, type: "level_up",
      title: `${ai?.name ?? "Your AI"} reached Level ${row.new_level}: ${levelForXp(row.new_xp).name}!${unlocks.length ? ` Unlocked ${unlocks.map((u) => u.label).join(", ")}.` : ""}`,
      detail: { level: row.new_level, unlocks: unlocks.map((u) => u.id) },
    });
  }
}

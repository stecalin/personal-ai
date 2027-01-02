import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ACHIEVEMENTS, TIER_XP, earned, type AchievementStats, type AllStats } from "@/lib/achievements";
import type { GrowthStats } from "@/lib/growth";
import { awardXp } from "@/lib/growth-server";

export async function loadStats(db: SupabaseClient, aiId: string): Promise<AllStats | null> {
  const [g, x, ai] = await Promise.all([
    db.rpc("growth_stats", { target_ai: aiId }),
    db.rpc("achievement_stats", { target_ai: aiId }),
    db.from("ais").select("level").eq("id", aiId).single(),
  ]);
  if (g.error || x.error || ai.error) { console.error("[achievements]", (g.error ?? x.error ?? ai.error)?.message); return null; }
  return { ...(g.data as GrowthStats), ...(x.data as AchievementStats), level: ai.data.level as number };
}

/**
 * Grants any newly earned badges (service-role client; idempotent: each badge once per AI),
 * adds their XP and a timeline event. Returns the keys unlocked just now.
 */
export async function syncAchievements(admin: SupabaseClient, userId: string, aiId: string, stats?: AllStats | null): Promise<string[]> {
  const s = stats ?? (await loadStats(admin, aiId));
  if (!s) return [];
  const got = earned(s);
  if (!got.length) return [];
  const { data, error } = await admin.from("achievements")
    .upsert(got.map((g) => ({ user_id: userId, ai_id: aiId, key: g.key })), { onConflict: "ai_id,key", ignoreDuplicates: true })
    .select("key");
  if (error) { console.error("[achievements]", error.message); return []; }
  const fresh = (data ?? []).map((r) => r.key as string);
  if (!fresh.length) return [];
  const defs = fresh.map((k) => ACHIEVEMENTS.find((x) => x.key === k)!).filter(Boolean);
  const xp = defs.reduce((n, d) => n + TIER_XP[d.tier], 0);
  await admin.from("growth_events").insert(defs.map((d) => ({
    user_id: userId, ai_id: aiId, type: "achievement", title: `${d.emoji} Badge unlocked: ${d.title}`,
    detail: { key: d.key, tier: d.tier }, xp_delta: TIER_XP[d.tier],
  })));
  await awardXp(admin, userId, aiId, xp);
  return fresh;
}

/** Fire-and-forget wrapper for after(): never throws. */
export const syncAchievementsSafe = (admin: SupabaseClient, userId: string, aiId: string) =>
  syncAchievements(admin, userId, aiId).catch((e) => { console.error("[achievements]", e); return []; });

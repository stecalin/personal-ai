export const metadata = { title: "Profile" };
import { requireAI } from "@/lib/auth";
import type { GrowthStats } from "@/lib/growth";
import { loadStats, syncAchievements } from "@/lib/achievements-server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { StyleProfile } from "@/lib/style/refresh";
import { ProfileClient, type Post } from "./profile-client";

export default async function ProfilePage() {
  const { user, ai } = await requireAI();
  const supabase = await createClient();
  // Badges first: anything newly earned is granted (and its XP added) before the page reads the AI.
  const allStats = await loadStats(supabase, ai.id);
  const fresh = await syncAchievements(createAdminClient(), user.id, ai.id, allStats);
  const [{ data: freshAi }, badges, chunks, facts, events, style] = await Promise.all([
    fresh.length ? supabase.from("ais").select("xp,level").eq("id", ai.id).single() : Promise.resolve({ data: null }),
    supabase.from("achievements").select("key,unlocked_at").eq("ai_id", ai.id),
    supabase.from("memory_chunks").select("id,content,metadata,created_at").eq("ai_id", ai.id).eq("for_knowledge", true).order("created_at", { ascending: false }).limit(60),
    supabase.from("facts").select("id,subject,predicate,object,category,created_at").eq("ai_id", ai.id).order("created_at", { ascending: false }).limit(60),
    supabase.from("growth_events").select("id,type,title,created_at,xp_delta").eq("ai_id", ai.id).in("type", ["level_up", "born", "style_updated", "achievement"]).order("created_at", { ascending: false }).limit(30),
    supabase.from("style_profiles").select("profile_json").eq("ai_id", ai.id).maybeSingle(),
  ]);

  const posts: Post[] = (chunks.data ?? []).map((c) => {
    const m = (c.metadata ?? {}) as Record<string, string>;
    return {
      id: c.id, kind: (m.type as Post["kind"]) ?? "document", category: m.category ?? "other", created_at: c.created_at,
      title: m.subject || (m.type === "chat" ? m.participants : m.source) || "", body: c.content as string, source: m.source ?? "",
    };
  });
  const profile = style.data?.profile_json as StyleProfile | undefined;
  const bio = profile?.llm?.tone ? `${profile.llm.tone[0].toUpperCase()}${profile.llm.tone.slice(1)}.` : profile?.lines?.[0] ?? null;

  return (
    <ProfileClient
      userId={user.id}
      ai={freshAi ? { ...ai, ...freshAi } : ai}
      stats={(allStats ?? { memories: 0, facts: 0, words: 0 }) as GrowthStats}
      allStats={allStats}
      badges={(badges.data ?? []) as { key: string; unlocked_at: string }[]}
      fresh={fresh}
      posts={posts}
      facts={(facts.data ?? []) as Parameters<typeof ProfileClient>[0]["facts"]}
      milestones={(events.data ?? []) as Parameters<typeof ProfileClient>[0]["milestones"]}
      bio={bio}
    />
  );
}
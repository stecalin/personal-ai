export const metadata = { title: "Home" };
import { requireAI } from "@/lib/auth";
import { BACKGROUNDS, isBackgroundId } from "@/lib/avatars";
import type { GrowthStats } from "@/lib/growth";
import { createClient } from "@/lib/supabase/server";
import type { StyleProfile } from "@/lib/style/refresh";
import { DashboardClient } from "./dashboard-client";
import type { EventRow, FactRow, UploadLite } from "./types";

export default async function DashboardPage() {
  const { user, ai } = await requireAI();
  const supabase = await createClient();
  const [stats, facts, uploads, events, style] = await Promise.all([
    supabase.rpc("growth_stats", { target_ai: ai.id }),
    supabase.from("facts").select("id,subject,predicate,object,subject_type,object_type,category").eq("ai_id", ai.id).order("created_at", { ascending: false }).limit(300),
    supabase.from("uploads").select("id,filename,category,status,kind").eq("ai_id", ai.id).order("created_at", { ascending: false }).limit(60),
    supabase.from("growth_events").select("id,type,title,created_at,xp_delta").eq("ai_id", ai.id).order("created_at", { ascending: false }).limit(30),
    supabase.from("style_profiles").select("profile_json,sample_count").eq("ai_id", ai.id).maybeSingle(),
  ]);
  return (
    <DashboardClient
      userId={user.id}
      ai={ai}
      dark={isBackgroundId(ai.theme_bg) && BACKGROUNDS[ai.theme_bg].dark}
      initialStats={stats.data as GrowthStats}
      initialFacts={(facts.data ?? []) as FactRow[]}
      initialUploads={(uploads.data ?? []) as UploadLite[]}
      initialEvents={(events.data ?? []) as EventRow[]}
      initialStyle={{ profile: (style.data?.profile_json as StyleProfile) ?? null, count: style.data?.sample_count ?? 0 }}
    />
  );
}
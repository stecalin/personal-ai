export const metadata = { title: "Write like me" };
import { StyleCard } from "@/components/ai/style-card";
import { requireAI } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { StyleProfile } from "@/lib/style/refresh";
import { Studio } from "./studio";

export default async function WritePage() {
  const { ai } = await requireAI();
  const supabase = await createClient();
  const { data } = await supabase.from("style_profiles").select("profile_json,sample_count").eq("ai_id", ai.id).maybeSingle();
  return (
    <div className="grid gap-12 pt-6 lg:grid-cols-[1fr_260px]">
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-medium tracking-tight">Write like me</h1>
          <p className="text-muted-foreground">Say what you want to send. {ai.name} drafts it in your voice.</p>
        </div>
        <Studio />
      </div>
      <aside className="lg:pt-16">
        <StyleCard profile={(data?.profile_json as StyleProfile) ?? null} sampleCount={data?.sample_count ?? 0} />
      </aside>
    </div>
  );
}
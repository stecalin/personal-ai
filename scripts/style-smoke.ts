// Style profile check: npm run test:style
import { createClient } from "@supabase/supabase-js";
import { runJob } from "@/lib/ingest/pipeline";
import { analyzeStyle, describeStyle } from "@/lib/style/analyze";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const check = (label: string, ok: boolean) => console.log(`${ok ? "PASS" : "FAIL"} ${label}`);

const SAMPLES = [
  "Hey Dana,\n\nThe sink is leaking again!! Could someone come by this week?\n\nBest,\nSteve",
  "Hey Sam,\n\nThanks so much for the help yesterday!! Really appreciate it 🙏\n\nBest,\nSteve",
  "Hey team,\n\nQuick update... the launch moved to Friday. Let me know if that works!!\n\nBest,\nSteve",
];

async function main() {
  const stats = analyzeStyle(SAMPLES);
  const lines = describeStyle(stats);
  console.log("  " + lines.join("\n  "));
  check("detects greeting", stats.greetings[0]?.text === "hey");
  check("detects sign-off", stats.signOffs[0]?.text === "Best");
  check("detects !!", stats.doubleExclaim);

  const { data: u } = await admin.auth.admin.createUser({ email: `style-${Date.now()}@example.com`, password: "test-password-123", email_confirm: true });
  const uid = u.user!.id;
  try {
    const { data: ai } = await admin.from("ais").insert({ user_id: uid, name: "TestAI", consent_at: new Date().toISOString() }).select("id").single();
    for (const text of SAMPLES) {
      const { data: up } = await admin.from("uploads").insert({ user_id: uid, ai_id: ai!.id, kind: "studio_edit", filename: "edit", raw_text: text, use_for_style: true, use_for_knowledge: false }).select("id").single();
      const { data: job } = await admin.from("ingestion_jobs").insert({ user_id: uid, upload_id: up!.id }).select("id").single();
      await runJob(job!.id);
    }
    const { data: prof } = await admin.from("style_profiles").select("sample_count,summary").eq("ai_id", ai!.id).single();
    check(`profile saved from ${prof?.sample_count} samples`, prof?.sample_count === 3 && /Best/.test(prof?.summary ?? ""));
    const { count } = await admin.from("memory_chunks").select("id", { count: "exact", head: true }).eq("ai_id", ai!.id).eq("for_knowledge", true);
    check("style-only samples are not used as knowledge", count === 0);
    const { data: ev } = await admin.from("growth_events").select("title").eq("ai_id", ai!.id).eq("type", "style_updated");
    check("timeline shows style updates", (ev ?? []).length > 0);
  } finally {
    await admin.auth.admin.deleteUser(uid);
    console.log("cleaned up");
  }
}
main().catch((e) => { console.error(e); process.exit(1); });

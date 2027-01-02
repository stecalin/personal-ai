// Real-database check: badges are granted once, XP is added once, users can read but not write them.
import { createClient } from "@supabase/supabase-js";
import { syncAchievements } from "../src/lib/achievements-server";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
let failed = 0;
const check = (name: string, ok: boolean, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name} ${extra}`); if (!ok) failed++; };

async function main() {
const email = `ach-${Date.now()}@example.com`, password = `pw-${crypto.randomUUID()}`;
const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
const userId = u.user!.id;
try {
  const { data: ai, error: aiErr } = await admin.from("ais").insert({ user_id: userId, name: "AchAI", consent_at: new Date().toISOString() }).select("id,xp").single();
  if (aiErr) throw aiErr;
  await admin.from("conversations").insert({ user_id: userId, ai_id: ai!.id, title: "hi", pinned_at: new Date().toISOString() });

  const first = await syncAchievements(admin, userId, ai!.id);
  check("first chat + pin unlocked", first.includes("first_chat") && first.includes("pinned_1"), JSON.stringify(first));
  const again = await syncAchievements(admin, userId, ai!.id);
  check("second sync grants nothing", again.length === 0);
  const { data: after } = await admin.from("ais").select("xp").eq("id", ai!.id).single();
  check("XP added once (15 + 15)", after!.xp - ai!.xp === 30, `xp=${after!.xp}`);

  const user = createClient(url, anon, { auth: { persistSession: false } });
  await user.auth.signInWithPassword({ email, password });
  const { data: mine } = await user.from("achievements").select("key");
  check("user can read own badges", (mine ?? []).length === 2);
  const { error: insErr } = await user.from("achievements").insert({ user_id: userId, ai_id: ai!.id, key: "level_10" });
  check("user can't award themselves a badge", !!insErr);
  const { error: delErr, count } = await user.from("achievements").delete({ count: "exact" }).eq("ai_id", ai!.id);
  check("user can't delete badges", !!delErr || count === 0);
} finally {
  await admin.auth.admin.deleteUser(userId);
}
}
main().then(() => process.exit(failed ? 1 : 0), (e) => { console.error("ERR", JSON.stringify(e)); process.exit(1); });

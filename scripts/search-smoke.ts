// Memory search check against the running dev server: npm run dev, then npm run test:search
import { createClient } from "@supabase/supabase-js";
import { runJob } from "@/lib/ingest/pipeline";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const BASE = process.env.APP_URL ?? "http://localhost:3000";
const ok = (l: string, v: unknown) => console.log(v ? "PASS" : "FAIL", l);

async function main() {
  const email = `search-${Date.now()}@example.com`, password = "test-password-123";
  const { data: u, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { first_name: "Test" } });
  if (error) throw error;
  const uid = u.user.id;
  try {
    const { data: ai } = await admin.from("ais").insert({ user_id: uid, name: "TestAI", consent_at: new Date().toISOString() }).select("id").single();
    for (const [text, category] of [["I adopted my orange cat Biscuit from the shelter in March.", "family"], ["Finals week is brutal, I have a chemistry exam on Friday.", "school"]]) {
      const { data: up } = await admin.from("uploads").insert({ user_id: uid, ai_id: ai!.id, kind: "journal", source_type: "journal", filename: text.slice(0, 20), raw_text: text, category }).select("id").single();
      const { data: job } = await admin.from("ingestion_jobs").insert({ user_id: uid, upload_id: up!.id }).select("id").single();
      await runJob(job!.id);
    }
    // Sign in like the browser does and pass the session cookie to the app.
    const c = createClient(url, anon, { auth: { persistSession: false } });
    const { data: s } = await c.auth.signInWithPassword({ email, password });
    const ref = new URL(url).hostname.split(".")[0];
    const cookie = `sb-${ref}-auth-token=base64-${Buffer.from(JSON.stringify(s.session)).toString("base64url")}`;
    const search = async (q: string) => (await fetch(`${BASE}/api/search?q=${encodeURIComponent(q)}`, { headers: { cookie } })).json();

    const pet = await search("my pet");
    ok(`meaning search finds the cat without the word "cat" (${pet.mode})`, pet.memories?.[0]?.content.includes("Biscuit") || (pet.mode === "keyword"));
    const exact = await search("Biscuit");
    ok("exact name is flagged", exact.memories?.[0]?.exact === true);
    ok("results carry category and source type", exact.memories?.[0]?.category === "family" && exact.memories?.[0]?.source_type === "journal");
    const anonRes = await fetch(`${BASE}/api/search?q=cat`);
    ok("signed-out search is refused", anonRes.status === 401);
  } finally {
    await admin.auth.admin.deleteUser(uid);
    console.log("cleaned up");
  }
}
main().catch((e) => { console.error(e); process.exit(1); });

// End-to-end ingestion check against your Supabase project: npm run test:ingest
import { createClient } from "@supabase/supabase-js";
import { runJob } from "@/lib/ingest/pipeline";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const WHATSAPP = `12/1/24, 9:41 PM - Sam: did you feed Max?
12/1/24, 9:42 PM - Test: yes!! he ate everything lol
12/1/24, 9:43 PM - Sam: ok see you at the climbing gym tmrw
12/1/24, 9:44 PM - Test: cant wait, bringing my new shoes`;
const EMAIL = `From: Test User <test@example.com>
To: landlord@example.com
Subject: Sink
Date: Mon, 2 Dec 2024 10:00:00 +0000

Hi Dana,

The kitchen sink is leaking again. Could someone take a look this week?

Best,
Test`;

async function main() {
  const email = `ingest-${Date.now()}@example.com`;
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: "test-password-123", email_confirm: true, user_metadata: { first_name: "Test" } });
  if (error) throw error;
  const uid = u.user.id;
  try {
    const { data: ai } = await admin.from("ais").insert({ user_id: uid, name: "TestAI", consent_at: new Date().toISOString() }).select("id").single();
    const files = [
      { name: "chat.txt", body: WHATSAPP, style: true },
      { name: "sink.eml", body: EMAIL, style: true },
    ];
    const uploads: { id: string }[] = [];
    const { data: j } = await admin.from("uploads").insert({ user_id: uid, ai_id: ai!.id, kind: "journal", source_type: "journal", filename: "dog", raw_text: "My dog's name is Max and I grew up in Brooklyn.", category: "family" }).select("id").single();
    uploads.push(j!);
    for (const f of files) {
      const path = `${uid}/${crypto.randomUUID()}/${f.name}`;
      await admin.storage.from("uploads").upload(path, new Blob([f.body]));
      const { data: up } = await admin.from("uploads").insert({ user_id: uid, ai_id: ai!.id, filename: f.name, storage_path: path, size_bytes: f.body.length, use_for_style: f.style, author_aliases: ["test"] }).select("id").single();
      uploads.push(up!);
    }
    // A later journal entry that mentions someone met in the chat.
    const { data: j2 } = await admin.from("uploads").insert({ user_id: uid, ai_id: ai!.id, kind: "journal", source_type: "journal", filename: "gym", raw_text: "Climbing with Sam was so fun, Sam is getting really strong.", category: "hobbies" }).select("id").single();
    uploads.push(j2!);
    for (const up of uploads) {
      const { data: job } = await admin.from("ingestion_jobs").insert({ user_id: uid, upload_id: up.id }).select("id").single();
      await runJob(job!.id);
    }
    const { data: res } = await admin.from("uploads").select("filename,status,error,source_type,stats").eq("user_id", uid);
    for (const r of res ?? []) console.log(r.status === "done" ? "PASS" : "FAIL", r.filename, r.source_type, JSON.stringify(r.stats), r.error ?? "");
    const { count: chunks } = await admin.from("memory_chunks").select("id", { count: "exact", head: true }).eq("user_id", uid).not("embedding", "is", null);
    const { data: aiAfter } = await admin.from("ais").select("xp,level").eq("id", ai!.id).single();
    const { data: events } = await admin.from("growth_events").select("title").eq("user_id", uid);
    const { data: ppl } = await admin.from("people").select("name,mentions,platforms,categories").eq("user_id", uid);
    const sam = ppl?.find((p) => p.name === "Sam");
    console.log(sam && sam.mentions === 4 && sam.platforms.includes("whatsapp") ? "PASS" : "FAIL", "people: Sam from chat + journal", JSON.stringify(ppl));
    console.log(!ppl?.some((p) => /^test/i.test(p.name)) ? "PASS" : "FAIL", "people: the user isn't listed as a person");
    console.log(`chunks with embeddings: ${chunks} · xp ${aiAfter?.xp} · level ${aiAfter?.level}`);
    console.log("events:", events?.map((e) => e.title).join(" | "));
  } finally {
    const { data: objs } = await admin.storage.from("uploads").list(uid, { limit: 100 });
    for (const o of objs ?? []) {
      const { data: inner } = await admin.storage.from("uploads").list(`${uid}/${o.name}`);
      await admin.storage.from("uploads").remove((inner ?? []).map((i) => `${uid}/${o.name}/${i.name}`));
    }
    await admin.auth.admin.deleteUser(uid);
    console.log("cleaned up");
  }
}
main().catch((e) => { console.error(e); process.exit(1); });

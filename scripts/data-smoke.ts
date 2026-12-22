// Memory manager / export / delete-everything check: npm run test:data
import { createClient } from "@supabase/supabase-js";
import { unzipSync, strFromU8 } from "fflate";
import { buildExport, deleteEverything, listUserFiles } from "@/lib/data-admin";
import { runJob } from "@/lib/ingest/pipeline";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const check = (label: string, ok: boolean) => console.log(`${ok ? "PASS" : "FAIL"} ${label}`);
const count = async (t: string, col: string, v: string) => (await admin.from(t).select("id", { count: "exact", head: true }).eq(col, v)).count ?? 0;

async function main() {
  const email = `data-${Date.now()}@example.com`, password = "test-password-123";
  const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const uid = u.user!.id;
  let deleted = false;
  try {
    const user = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    await user.auth.signInWithPassword({ email, password });
    const { data: ai } = await user.from("ais").insert({ user_id: uid, name: "DataAI", consent_at: new Date().toISOString() }).select("id").single();

    // A file upload with a fact attached to it.
    const path = `${uid}/${crypto.randomUUID()}/notes.txt`;
    await user.storage.from("uploads").upload(path, new Blob(["I love hiking in the Catskills every fall. My sister Ana lives in Denver."]));
    const { data: up } = await user.from("uploads").insert({ ai_id: ai!.id, filename: "notes.txt", storage_path: path, size_bytes: 70 }).select("id").single();
    const { data: job } = await user.from("ingestion_jobs").insert({ upload_id: up!.id }).select("id").single();
    await runJob(job!.id);
    const { data: fact } = await user.from("facts").insert({ ai_id: ai!.id, upload_id: up!.id, subject: "Ana", predicate: "lives in", object: "Denver", subject_type: "person", object_type: "place" }).select("id").single();

    // Edit + forget a fact (RLS client, like the server actions).
    const { error: editErr } = await user.from("facts").update({ object: "Boulder" }).eq("id", fact!.id);
    check("edit a fact", !editErr);

    // Export
    const zip = unzipSync(await buildExport(user, uid));
    const names = Object.keys(zip);
    const chunks = JSON.parse(strFromU8(zip["data/memory_chunks.json"]));
    check(`export has data + original file (${names.length} entries)`, names.includes("data/facts.json") && names.some((n) => n.endsWith("notes.txt")));
    check("export omits embeddings", chunks.length > 0 && !("embedding" in chunks[0]));

    // Forget one memory chunk
    const { data: c } = await user.from("memory_chunks").select("id").eq("upload_id", up!.id).limit(1).single();
    await user.from("memory_chunks").delete().eq("id", c!.id);
    check("forget a memory", (await count("memory_chunks", "id", c!.id)) === 0);

    // Delete the upload → cascades
    await user.storage.from("uploads").remove([path]);
    await user.from("uploads").delete().eq("id", up!.id);
    check("deleting an upload removes its facts + memories", (await count("facts", "upload_id", up!.id)) + (await count("memory_chunks", "upload_id", up!.id)) === 0);

    // Another file, then delete everything
    await user.storage.from("uploads").upload(`${uid}/${crypto.randomUUID()}/b.txt`, new Blob(["bye"]));
    await deleteEverything(admin, uid);
    deleted = true;
    const left = (await count("ais", "user_id", uid)) + (await count("growth_events", "user_id", uid)) + (await count("uploads", "user_id", uid));
    check("delete everything leaves no rows", left === 0);
    check("delete everything leaves no files", (await listUserFiles(admin, uid)).length === 0);
    check("account is gone", !(await admin.auth.admin.getUserById(uid)).data.user);
  } finally {
    if (!deleted) await admin.auth.admin.deleteUser(uid);
    console.log("cleaned up");
  }
}
main().catch((e) => { console.error(e); process.exit(1); });

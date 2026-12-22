import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { strToU8, zipSync, type Zippable } from "fflate";

/** Lists every storage object under a user's folder (recursive). */
export async function listUserFiles(client: SupabaseClient, userId: string): Promise<string[]> {
  const out: string[] = [];
  const walk = async (prefix: string) => {
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await client.storage.from("uploads").list(prefix, { limit: 100, offset });
      if (error || !data?.length) return;
      for (const item of data) {
        const path = `${prefix}/${item.name}`;
        if (item.id) out.push(path); // files have ids, folders don't
        else await walk(path);
      }
      if (data.length < 100) return;
    }
  };
  await walk(userId);
  return out;
}

const TABLES = ["ais", "uploads", "facts", "style_profiles", "conversations", "messages", "feedback", "growth_events"] as const;

/** Builds the "Export my data" zip using the user's RLS client: it can only ever see their own rows. */
export async function buildExport(supabase: SupabaseClient, userId: string): Promise<Uint8Array> {
  const files: Zippable = {};
  const json = (v: unknown) => strToU8(JSON.stringify(v, null, 2));

  const { data: profile } = await supabase.from("profiles").select("*").maybeSingle();
  files["data/profile.json"] = json(profile);
  for (const t of TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase.from(t).select("*").range(from, from + 999);
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    files[`data/${t}.json`] = json(rows);
  }
  // Memories without the 1024-number embedding vectors (not useful outside the app).
  const chunks: unknown[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from("memory_chunks").select("id,upload_id,chunk_index,content,is_style_sample,for_knowledge,metadata,created_at").range(from, from + 999);
    chunks.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  files["data/memory_chunks.json"] = json(chunks);

  for (const path of await listUserFiles(supabase, userId)) {
    const { data } = await supabase.storage.from("uploads").download(path);
    if (data) files[`files/${path.slice(userId.length + 1)}`] = [new Uint8Array(await data.arrayBuffer()), { level: 0 }];
  }
  files["README.txt"] = strToU8(
    "Your MyAI data export.\n\ndata/  everything stored about you, as JSON (embeddings omitted)\nfiles/ the original files you uploaded\n",
  );
  return zipSync(files, { level: 6 });
}

/** Permanently deletes a user's files and account. Every table cascades from auth.users. */
export async function deleteEverything(admin: SupabaseClient, userId: string) {
  const paths = await listUserFiles(admin, userId);
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage.from("uploads").remove(paths.slice(i, i + 100));
    if (error) throw new Error(`Couldn't delete files: ${error.message}`);
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw new Error(`Couldn't delete account: ${error.message}`);
}

"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAI } from "@/lib/auth";
import { getEmbeddingProvider, toVector } from "@/lib/embeddings";
import { CATEGORIES } from "@/lib/ingest/limits";
import { refreshStyleProfile } from "@/lib/style/refresh";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { PAGE, type ChunkItem, type FactItem, type UploadItem } from "./types";

/** Escapes LIKE wildcards and strips characters that would break PostgREST's or() syntax. */
const like = (q: string) => `%${q.replace(/[%_\\]/g, (c) => `\\${c}`).replace(/[(),*]/g, " ").trim()}%`;

export async function listFacts(q = "", offset = 0): Promise<FactItem[]> {
  const { ai } = await requireAI();
  const supabase = await createClient();
  let query = supabase.from("facts").select("id,subject,predicate,object,category,source,created_at").eq("ai_id", ai.id);
  if (q.trim()) { const p = like(q); query = query.or(`subject.ilike.${p},predicate.ilike.${p},object.ilike.${p}`); }
  const { data } = await query.order("created_at", { ascending: false }).range(offset, offset + PAGE - 1);
  return (data ?? []) as FactItem[];
}

export async function listChunks(q = "", offset = 0): Promise<ChunkItem[]> {
  const { ai } = await requireAI();
  const supabase = await createClient();
  let query = supabase.from("memory_chunks").select("id,content,metadata,is_style_sample,for_knowledge,created_at").eq("ai_id", ai.id);
  if (q.trim()) query = query.ilike("content", like(q));
  const { data } = await query.order("created_at", { ascending: false }).range(offset, offset + PAGE - 1);
  return (data ?? []) as ChunkItem[];
}

export async function listUploads(q = "", offset = 0): Promise<UploadItem[]> {
  const { ai } = await requireAI();
  const supabase = await createClient();
  let query = supabase.from("uploads").select("id,kind,filename,category,status,size_bytes,stats,created_at").eq("ai_id", ai.id);
  if (q.trim()) query = query.ilike("filename", like(q));
  const { data } = await query.order("created_at", { ascending: false }).range(offset, offset + PAGE - 1);
  return (data ?? []) as UploadItem[];
}

const factPatch = z.object({
  subject: z.string().trim().min(1).max(200),
  predicate: z.string().trim().min(1).max(200),
  object: z.string().trim().min(1).max(500),
  category: z.enum(CATEGORIES),
});

export async function updateFact(id: string, patch: z.input<typeof factPatch>) {
  const parsed = factPatch.safeParse(patch);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await requireAI();
  const f = parsed.data;
  let embedding: string | undefined;
  try {
    const [v] = await getEmbeddingProvider().embed([`${f.subject} ${f.predicate} ${f.object}`], "document");
    embedding = toVector(v);
  } catch { /* keep the old embedding if the provider is down */ }
  const supabase = await createClient();
  const { error } = await supabase.from("facts").update({ ...f, ...(embedding ? { embedding } : {}) }).eq("id", id);
  if (error) return { error: error.code === "23505" ? "Your AI already knows that exact fact." : error.message };
  revalidatePath("/dashboard");
  return {};
}

export async function forgetFact(id: string) {
  await requireAI();
  const supabase = await createClient();
  const { error } = await supabase.from("facts").delete().eq("id", id);
  revalidatePath("/dashboard");
  return error ? { error: error.message } : {};
}

export async function forgetChunk(id: string) {
  const { user, ai } = await requireAI();
  const supabase = await createClient();
  const { data, error } = await supabase.from("memory_chunks").delete().eq("id", id).select("is_style_sample");
  if (error) return { error: error.message };
  if (data?.[0]?.is_style_sample) await refreshStyleProfile(createAdminClient(), user.id, ai.id).catch(() => {});
  revalidatePath("/dashboard");
  return {};
}

/** Deletes an upload, its original file, and (by cascade) every memory and fact learned from it. */
export async function deleteUpload(id: string) {
  const { user, ai } = await requireAI();
  const supabase = await createClient();
  const { data: up } = await supabase.from("uploads").select("storage_path,use_for_style").eq("id", id).maybeSingle();
  if (!up) return { error: "Not found" };
  if (up.storage_path) {
    const { error } = await supabase.storage.from("uploads").remove([up.storage_path]);
    if (error) return { error: `Couldn't delete the file: ${error.message}` };
  }
  const { error } = await supabase.from("uploads").delete().eq("id", id);
  if (error) return { error: error.message };
  if (up.use_for_style) await refreshStyleProfile(createAdminClient(), user.id, ai.id).catch(() => {});
  revalidatePath("/dashboard");
  revalidatePath("/feed");
  return {};
}

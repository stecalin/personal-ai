import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ClaudeUnavailableError } from "@/lib/ai/claude";
import { embedAll, toVector } from "@/lib/embeddings";
import { syncAchievementsSafe } from "@/lib/achievements-server";
import { awardXp } from "@/lib/growth-server";
import { refreshStyleProfile } from "@/lib/style/refresh";
import { XP } from "@/lib/growth";
import { createAdminClient } from "@/lib/supabase/server";
import { chunkText, approxTokens } from "./chunk";
import { extractFacts } from "./facts";
import { extOf, isAllowedExt, MAX_CHUNKS_PER_UPLOAD, MAX_FACT_CHUNKS_PER_UPLOAD } from "./limits";
import { parseFile, parseJournal, type ParseResult } from "./parse";
import { PeopleCollector } from "./people";

const MAX_ATTEMPTS = 3;
const STALE_MS = 3 * 60_000;

interface Upload {
  id: string; user_id: string; ai_id: string; kind: string; filename: string; storage_path: string | null;
  raw_text: string | null; category: string; use_for_knowledge: boolean; use_for_style: boolean;
  author_aliases: string[]; created_at: string;
}

interface ChunkRow {
  content: string; for_knowledge: boolean; is_style_sample: boolean; metadata: Record<string, unknown>;
}

/** Atomically claims a job (queued, failed with retries left, or stale). Returns null if someone else has it. */
async function claim(admin: SupabaseClient, jobId: string) {
  const staleBefore = new Date(Date.now() - STALE_MS).toISOString();
  const { data } = await admin
    .from("ingestion_jobs")
    .select("id,user_id,upload_id,status,attempts,updated_at")
    .eq("id", jobId)
    .single();
  if (!data) return null;
  const claimable =
    data.status === "queued" ||
    (data.status === "error" && data.attempts < MAX_ATTEMPTS) ||
    (data.status === "running" && data.updated_at < staleBefore);
  if (!claimable) return null;
  // Optimistic lock on updated_at so two runners can't both claim it.
  const { data: claimed } = await admin
    .from("ingestion_jobs")
    .update({ status: "running", step: "starting", attempts: data.attempts + 1, error: null })
    .eq("id", jobId)
    .eq("updated_at", data.updated_at)
    .select("id,user_id,upload_id")
    .maybeSingle();
  return claimed;
}

export async function runJob(jobId: string): Promise<void> {
  const admin = createAdminClient();
  const job = await claim(admin, jobId);
  if (!job) return;
  const userId: string = job.user_id;

  const setJob = (patch: Record<string, unknown>) => admin.from("ingestion_jobs").update(patch).eq("id", jobId).eq("user_id", userId);
  const { data: upload } = await admin.from("uploads").select("*").eq("id", job.upload_id).eq("user_id", userId).single<Upload>();
  if (!upload) { await setJob({ status: "error", error: "Upload not found" }); return; }
  const setUpload = (patch: Record<string, unknown>) => admin.from("uploads").update(patch).eq("id", upload.id).eq("user_id", userId);
  const event = (type: string, title: string, detail: Record<string, unknown> = {}, xp_delta = 0) =>
    admin.from("growth_events").insert({ user_id: userId, ai_id: upload.ai_id, type, title, detail: { upload_id: upload.id, ...detail }, xp_delta });

  try {
    await setUpload({ status: "processing", error: null });

    // 1. Extract text
    await setJob({ step: "extracting", progress: 5 });
    const { data: authUser } = await admin.auth.admin.getUserById(userId);
    const { data: profile } = await admin.from("profiles").select("first_name").eq("id", userId).maybeSingle();
    const userName = profile?.first_name || "the user";
    const aliases = [...upload.author_aliases, authUser.user?.email ?? "", profile?.first_name ?? ""]
      .map((a) => a.toLowerCase().trim()).filter((a) => a.length > 1);

    const isMe = (n: string) => { const w = n.toLowerCase().trim(); return aliases.some((a) => w === a || w.includes(a)); };
    const people = new PeopleCollector(isMe, upload.created_at);
    let parsed: ParseResult;
    if (upload.kind === "journal" || upload.kind === "studio_edit") {
      parsed = parseJournal(upload.raw_text ?? "");
    } else {
      const ext = extOf(upload.filename);
      if (!isAllowedExt(ext) || !upload.storage_path) throw new Error("Unsupported file type");
      // Never let the service role read outside the owner's folder.
      if (!upload.storage_path.startsWith(`${userId}/`) || upload.storage_path.includes("..")) throw new Error("Invalid file location");
      const { data: blob, error } = await admin.storage.from("uploads").download(upload.storage_path);
      if (error || !blob) throw new Error(`Couldn't read the file from storage: ${error?.message ?? "missing"}`);
      parsed = await parseFile(await blob.arrayBuffer(), ext, { filename: upload.filename, aliases, useForStyle: upload.use_for_style, people });
    }
    if (!parsed.units.length) throw new Error("No readable text found in this file");

    // 2. Chunk (deterministic, so a resumed job continues where it stopped)
    await setJob({ step: "chunking", progress: 10 });
    const rows: ChunkRow[] = [];
    let words = 0;
    for (const unit of parsed.units) {
      const styleOnly = unit.metadata.style_only === true;
      const forKnowledge = upload.use_for_knowledge && !styleOnly;
      const isStyle = upload.use_for_style && unit.ownWriting;
      if (!forKnowledge && !isStyle) continue;
      if (!styleOnly) words += unit.text.split(/\s+/).filter(Boolean).length;
      for (const content of chunkText(unit.text)) {
        rows.push({
          content,
          for_knowledge: forKnowledge,
          is_style_sample: isStyle,
          metadata: { ...unit.metadata, source: upload.filename, category: upload.category, source_type: parsed.sourceType, date: unit.metadata.date ?? upload.created_at },
        });
      }
    }
    if (!rows.length) throw new Error(upload.use_for_style && !upload.use_for_knowledge
      ? "No writing by you was found. Add the name or email you use in this file under \"Your name in chats/emails\"."
      : "Nothing to learn from this file");
    const truncated = rows.length > MAX_CHUNKS_PER_UPLOAD;
    const all = rows.slice(0, MAX_CHUNKS_PER_UPLOAD);

    // 3. Embed + store (skip chunks already stored by an earlier attempt)
    const { count: already } = await admin.from("memory_chunks").select("id", { count: "exact", head: true }).eq("upload_id", upload.id).eq("user_id", userId);
    const startAt = already ?? 0;
    const todo = all.slice(startAt);
    await setJob({ step: "embedding", progress: 15 + Math.round((startAt / all.length) * 55) });
    await embedAll(todo.map((r) => r.content), "document", async (done, vectors, start) => {
      const batch = vectors.map((v, i) => {
        const r = todo[start + i];
        return {
          user_id: userId, ai_id: upload.ai_id, upload_id: upload.id, chunk_index: startAt + start + i,
          content: r.content, embedding: toVector(v), token_count: approxTokens(r.content),
          for_knowledge: r.for_knowledge, is_style_sample: r.is_style_sample, metadata: r.metadata,
        };
      });
      const { error } = await admin.from("memory_chunks").upsert(batch, { onConflict: "upload_id,chunk_index", ignoreDuplicates: true });
      if (error) throw new Error(`Saving memories failed: ${error.message}`);
      await setJob({ step: "embedding", progress: 15 + Math.round(((startAt + done) / all.length) * 55) });
    });

    // 4. Fact extraction with Claude (optional)
    let factsAdded = 0;
    let factsStatus = "skipped";
    const knowledge = all.filter((r) => r.for_knowledge);
    if (knowledge.length) {
      await setJob({ step: "extracting facts", progress: 72 });
      // Sample evenly across big uploads to cap cost.
      const step = Math.max(1, Math.ceil(knowledge.length / MAX_FACT_CHUNKS_PER_UPLOAD));
      const sample = knowledge.filter((_, i) => i % step === 0).slice(0, MAX_FACT_CHUNKS_PER_UPLOAD).map((r) => r.content);
      const batches: string[][] = [];
      for (let i = 0; i < sample.length; i += 8) batches.push(sample.slice(i, i + 8));
      try {
        for (let b = 0; b < batches.length; b++) {
          const facts = await extractFacts(batches[b], userName);
          if (facts.length) {
            const vectors = await embedAll(facts.map((f) => `${f.subject} ${f.predicate} ${f.object}`), "document");
            const { data: inserted, error } = await admin.from("facts").upsert(
              facts.map((f, i) => ({
                user_id: userId, ai_id: upload.ai_id, upload_id: upload.id, subject: f.subject.trim(), predicate: f.predicate.trim(),
                object: f.object.trim(), subject_type: f.subject_type, object_type: f.object_type, category: f.category,
                confidence: f.confidence, fact_date: f.date, source: upload.filename, embedding: toVector(vectors[i]),
              })),
              { onConflict: "ai_id,fact_key", ignoreDuplicates: true },
            ).select("object");
            if (error) throw new Error(`Saving facts failed: ${error.message}`);
            for (const f of facts) {
              if (f.subject_type === "person") people.add(f.subject, f.date ?? undefined);
              if (f.object_type === "person") people.add(f.object, f.date ?? undefined);
            }
            if (inserted?.length) {
              factsAdded += inserted.length;
              const names = [...new Set(inserted.map((f) => f.object))].slice(0, 3).join(", ");
              await event("learned_fact", `Learned about ${names}${inserted.length > 3 ? ` and ${inserted.length - 3} more` : ""}`, { count: inserted.length });
            }
          }
          await setJob({ progress: 72 + Math.round(((b + 1) / batches.length) * 23) });
        }
        factsStatus = "done";
      } catch (err) {
        if (!(err instanceof ClaudeUnavailableError)) throw err;
        factsStatus = "claude_unavailable";
      }
    }

    // 5. Finish: people, stats, XP, timeline
    await setJob({ step: "finishing", progress: 97 });
    if (upload.use_for_knowledge && upload.kind !== "studio_edit") {
      const { data: known } = await admin.from("people").select("name,aliases").eq("ai_id", upload.ai_id).eq("user_id", userId).limit(500);
      people.scan(parsed.units
        .filter((u) => !u.metadata.style_only && (u.metadata.type === "journal" || u.metadata.type === "document"))
        .map((u) => ({ text: u.text, date: typeof u.metadata.date === "string" ? u.metadata.date : undefined })), known ?? []);
      const hits = people.list().map((h) => ({ ...h, category: upload.category }));
      if (hits.length) {
        const { error } = await admin.rpc("record_people", { target_ai: upload.ai_id, target_user: userId, hits });
        if (error) console.error("[people]", error.message);
      }
    }
    const styleChunks = all.filter((r) => r.is_style_sample).length;
    const stats = { words, chunks: all.length, style_chunks: styleChunks, facts: factsAdded, facts_status: factsStatus, truncated };
    await setUpload({ status: "done", stats, source_type: parsed.sourceType });
    const xp = (upload.kind === "journal" ? XP.journal : XP.upload)
      + Math.min(XP.maxWordsXpPerUpload, Math.floor(words / 100) * XP.perHundredWords)
      + factsAdded * XP.fact;
    const label = upload.kind === "journal" ? "a new memory" : upload.kind === "studio_edit" ? "your edited draft" : upload.filename;
    await event("upload_done", `Read ${label}`, { words, chunks: all.length, facts: factsAdded, facts_status: factsStatus, style_chunks: styleChunks }, xp);
    await awardXp(admin, userId, upload.ai_id, xp);
    await syncAchievementsSafe(admin, userId, upload.ai_id);
    if (styleChunks > 0) {
      await setJob({ step: "updating style", progress: 99 });
      await refreshStyleProfile(admin, userId, upload.ai_id).catch((e) => console.error("[style] refresh failed:", e));
    }
    await setJob({ status: "done", step: "done", progress: 100 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[ingest] job ${jobId} failed:`, message);
    await setJob({ status: "error", error: message.slice(0, 500) });
    await setUpload({ status: "error", error: message.slice(0, 500) });
  }
}

/** Resumes this user's queued, stale or retryable jobs, one at a time. */
export async function resumeJobs(userId: string, onlyUploadId?: string) {
  const admin = createAdminClient();
  // Jobs that died on their last attempt would otherwise show "processing" forever.
  const staleBefore = new Date(Date.now() - STALE_MS).toISOString();
  const { data: dead } = await admin.from("ingestion_jobs").update({ status: "error", error: "Processing timed out. Try again." })
    .eq("user_id", userId).eq("status", "running").gte("attempts", MAX_ATTEMPTS).lt("updated_at", staleBefore).select("upload_id");
  if (dead?.length) await admin.from("uploads").update({ status: "error", error: "Processing timed out. Try again." }).eq("user_id", userId).in("id", dead.map((d) => d.upload_id));
  let q = admin.from("ingestion_jobs").select("id").eq("user_id", userId).in("status", ["queued", "running", "error"]).lt("attempts", MAX_ATTEMPTS).order("created_at");
  if (onlyUploadId) q = q.eq("upload_id", onlyUploadId);
  const { data } = await q.limit(10);
  for (const j of data ?? []) await runJob(j.id);
}

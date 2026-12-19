import { after, NextResponse } from "next/server";
import { z } from "zod";
import { apiAuth, jsonError, uploadRateLimited } from "@/lib/api/guard";
import { CATEGORIES, extOf, isAllowedExt, MAX_FILE_BYTES } from "@/lib/ingest/limits";
import { runJob } from "@/lib/ingest/pipeline";

export const maxDuration = 300;

const body = z.object({
  storagePath: z.string().min(1).max(500),
  filename: z.string().min(1).max(255),
  size: z.number().int().positive().max(MAX_FILE_BYTES),
  mimeType: z.string().max(200).optional(),
  category: z.enum(CATEGORIES),
  useForKnowledge: z.boolean(),
  useForStyle: z.boolean(),
  aliases: z.array(z.string().trim().max(100)).max(10).default([]),
});

/** Registers a file the browser already put in Storage, then processes it in the background. */
export async function POST(req: Request) {
  const auth = await apiAuth();
  if ("error" in auth) return auth.error;
  const { user, ai, supabase } = auth;

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid request");
  const b = parsed.data;
  if (!b.useForKnowledge && !b.useForStyle) return jsonError("Choose knowledge, writing style, or both");
  if (!isAllowedExt(extOf(b.filename))) return jsonError("Unsupported file type");
  if (!b.storagePath.startsWith(`${user.id}/`) || b.storagePath.includes("..")) return jsonError("Invalid storage path", 403);
  if (await uploadRateLimited(supabase)) return jsonError("Too many uploads this hour. Try again later.", 429);

  const { data: upload, error } = await supabase
    .from("uploads")
    .insert({
      ai_id: ai.id, kind: "file", filename: b.filename, mime_type: b.mimeType, size_bytes: b.size, storage_path: b.storagePath,
      category: b.category, use_for_knowledge: b.useForKnowledge, use_for_style: b.useForStyle,
      author_aliases: b.aliases.filter(Boolean),
    })
    .select("id")
    .single();
  if (error) return jsonError(error.message, 500);
  const { data: job, error: jobErr } = await supabase.from("ingestion_jobs").insert({ upload_id: upload.id }).select("id").single();
  if (jobErr) return jsonError(jobErr.message, 500);

  after(() => runJob(job.id));
  return NextResponse.json({ uploadId: upload.id, jobId: job.id });
}

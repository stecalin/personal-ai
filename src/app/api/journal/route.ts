import { after, NextResponse } from "next/server";
import { z } from "zod";
import { apiAuth, jsonError, uploadRateLimited } from "@/lib/api/guard";
import { CATEGORIES } from "@/lib/ingest/limits";
import { runJob } from "@/lib/ingest/pipeline";

export const maxDuration = 120;

const body = z.object({
  text: z.string().trim().min(3, "Write a little more").max(5000),
  date: z.string().trim().max(40).nullable().optional(),
  category: z.enum(CATEGORIES),
});

/** Memory journal entry: stored as an upload with raw_text, processed like any other upload. */
export async function POST(req: Request) {
  const auth = await apiAuth();
  if ("error" in auth) return auth.error;
  const { ai, supabase } = auth;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid request");
  if (await uploadRateLimited(supabase)) return jsonError("Too many entries this hour. Try again later.", 429);
  const { text, date, category } = parsed.data;
  const raw = date ? `(${date}) ${text}` : text;

  const { data: upload, error } = await supabase
    .from("uploads")
    .insert({
      ai_id: ai.id, kind: "journal", source_type: "journal", filename: text.slice(0, 60), size_bytes: raw.length,
      raw_text: raw, category, use_for_knowledge: true, use_for_style: false,
    })
    .select("id")
    .single();
  if (error) return jsonError(error.message, 500);
  const { data: job, error: jobErr } = await supabase.from("ingestion_jobs").insert({ upload_id: upload.id }).select("id").single();
  if (jobErr) return jsonError(jobErr.message, 500);
  after(() => runJob(job.id));
  return NextResponse.json({ uploadId: upload.id });
}

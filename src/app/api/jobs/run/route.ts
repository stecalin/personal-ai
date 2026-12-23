import { after, NextResponse } from "next/server";
import { z } from "zod";
import { apiAuth, jsonError } from "@/lib/api/guard";
import { rateLimit } from "@/lib/api/rate-limit";
import { resumeJobs } from "@/lib/ingest/pipeline";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 300;

/** Resumes interrupted jobs; with uploadId, retries that upload (resetting its attempts). */
export async function POST(req: Request) {
  const auth = await apiAuth();
  if ("error" in auth) return auth.error;
  const { user, supabase } = auth;
  if (!(await rateLimit(supabase, "jobs", 20, 60_000))) return jsonError("Too many requests", 429);
  const parsed = z.object({ uploadId: z.string().uuid().optional() }).safeParse(await req.json().catch(() => ({})));
  const uploadId = parsed.success ? parsed.data.uploadId : undefined;
  if (uploadId) {
    // RLS check that it's the caller's upload, then reset it with the server client.
    const { data: own } = await supabase.from("uploads").select("id,status").eq("id", uploadId).maybeSingle();
    if (!own) return jsonError("Upload not found", 404);
    if (own.status !== "error") return jsonError("Only failed uploads can be retried", 409);
    const admin = createAdminClient();
    await admin.from("ingestion_jobs").update({ status: "queued", attempts: 0, error: null, progress: 0, step: "queued" }).eq("upload_id", uploadId).eq("user_id", user.id);
    await admin.from("uploads").update({ status: "pending", error: null }).eq("id", uploadId).eq("user_id", user.id);
  }
  after(() => resumeJobs(user.id, uploadId));
  return NextResponse.json({ ok: true });
}

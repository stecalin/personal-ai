import { after, NextResponse } from "next/server";
import { z } from "zod";
import { apiAuth, jsonError, uploadRateLimited } from "@/lib/api/guard";
import { rateLimit } from "@/lib/api/rate-limit";
import { XP } from "@/lib/growth";
import { syncAchievementsSafe } from "@/lib/achievements-server";
import { awardXp } from "@/lib/growth-server";
import { runJob } from "@/lib/ingest/pipeline";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 120;

const body = z.object({
  kind: z.enum(["studio", "chat"]),
  rating: z.union([z.literal(1), z.literal(-1)]).nullable().optional(),
  messageId: z.string().uuid().optional(),
  template: z.string().max(20).optional(),
  instruction: z.string().max(2000).optional(),
  output: z.string().max(10000).optional(),
  edited: z.string().max(10000).optional(),
});

/** 👍/👎 and edits. Edited studio drafts become new writing-style samples. */
export async function POST(req: Request) {
  const auth = await apiAuth();
  if ("error" in auth) return auth.error;
  const { user, ai, supabase } = auth;
  if (!(await rateLimit(supabase, "feedback", 30, 60_000))) return jsonError("Too much feedback at once", 429);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid request");
  const b = parsed.data;
  if (b.kind === "chat" && !b.messageId) return jsonError("messageId is required for chat feedback");

  let firstRating = b.kind === "chat"; // studio feedback earns XP only when an edit is saved
  if (b.kind === "chat" && b.messageId) { // one rating per message; XP only the first time
    const { data: old } = await supabase.from("feedback").delete().eq("message_id", b.messageId).select("id");
    firstRating = !old?.length;
  }
  const { error } = await supabase.from("feedback").insert({
    ai_id: ai.id, kind: b.kind, rating: b.rating ?? null, message_id: b.messageId ?? null,
    template: b.template, instruction: b.instruction, output: b.output, edited_output: b.edited,
  });
  if (error) return jsonError(error.message, 500);

  const edited = b.edited?.trim();
  let savedAsSample = false;
  if (b.kind === "studio" && edited && edited.length >= 20 && edited !== b.output?.trim() && !(await uploadRateLimited(supabase))) {
    const { data: up } = await supabase.from("uploads").insert({
      ai_id: ai.id, kind: "studio_edit", source_type: "document", filename: `Edited ${b.template ?? "draft"}: ${edited.slice(0, 40)}`,
      raw_text: edited, size_bytes: edited.length, use_for_knowledge: false, use_for_style: true,
    }).select("id").single();
    if (up) {
      const { data: job } = await supabase.from("ingestion_jobs").insert({ upload_id: up.id }).select("id").single();
      if (job) { after(() => runJob(job.id)); savedAsSample = true; firstRating = true; }
    }
  }
  if (firstRating) after(async () => { const admin = createAdminClient(); await awardXp(admin, user.id, ai.id, XP.feedback); await syncAchievementsSafe(admin, user.id, ai.id); });
  return NextResponse.json({ ok: true, savedAsSample });
}

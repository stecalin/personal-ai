import { z } from "zod";
import { apiAuth, jsonError } from "@/lib/api/guard";
import { rateLimit } from "@/lib/api/rate-limit";
import { ClaudeUnavailableError, withClaude } from "@/lib/ai/claude";
import { CLAUDE_MODEL } from "@/lib/ai/config";
import { buildSystemPrompt, wrapUserMessage } from "@/lib/ai/prompt";
import { retrieve, styleSamples } from "@/lib/ai/retrieve";
import { ADJUSTMENTS, studioInstructions, studioUserMessage, TEMPLATES, type AdjustmentId, type TemplateId } from "@/lib/ai/studio";

export const maxDuration = 120;

const body = z.object({
  template: z.enum(Object.keys(TEMPLATES) as [TemplateId, ...TemplateId[]]),
  instruction: z.string().trim().min(2).max(2000),
  incoming: z.string().trim().max(10000).optional(),
  previous: z.string().max(10000).optional(),
  adjust: z.enum(Object.keys(ADJUSTMENTS) as [AdjustmentId, ...AdjustmentId[]]).optional(),
});

export async function POST(req: Request) {
  const auth = await apiAuth();
  if ("error" in auth) return auth.error;
  const { ai, supabase } = auth;
  if (!(await rateLimit(supabase, "write", 15, 60_000))) return jsonError("Slow down a little, then try again.", 429);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid request");
  const b = parsed.data;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: object) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      try {
        const [ctx, samples, profile, style] = await Promise.all([
          retrieve(supabase, ai.id, `${b.instruction}\n${b.incoming?.slice(0, 500) ?? ""}`),
          styleSamples(supabase, ai.id, 4),
          supabase.from("profiles").select("first_name").maybeSingle(),
          supabase.from("style_profiles").select("summary").eq("ai_id", ai.id).maybeSingle(),
        ]);
        send({ type: "meta", sources: ctx.sources });
        const userName = profile.data?.first_name || "the user";
        const system = `${buildSystemPrompt({ base: ai.base, aiName: ai.name, userName, mode: "be_me", styleSummary: style.data?.summary, styleSamples: samples })}\n\n${studioInstructions(b.template)}`;
        await withClaude(async (claude) => {
          const s = claude.beta.messages.stream({
            model: CLAUDE_MODEL,
            max_tokens: 4000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: { effort: "low" },
            system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
            messages: [{ role: "user", content: wrapUserMessage(studioUserMessage(b), ctx) }],
          });
          for await (const ev of s) {
            if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") send({ type: "text", delta: ev.delta.text });
          }
        });
        send({ type: "done" });
      } catch (err) {
        if (err instanceof ClaudeUnavailableError) send({ type: "unavailable", message: `${err.message}. Writing drafts needs Claude, but your style profile below still updates for free.` });
        else { console.error("[write]", err); send({ type: "error", message: err instanceof Error ? err.message : "Something went wrong" }); }
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}

import { z } from "zod";
import { apiAuth, jsonError } from "@/lib/api/guard";
import { ClaudeUnavailableError, withClaude } from "@/lib/ai/claude";
import { CLAUDE_MODEL } from "@/lib/ai/config";
import { buildSystemPrompt, wrapUserMessage, type ChatMode } from "@/lib/ai/prompt";
import { retrieve, styleSamples, type Source } from "@/lib/ai/retrieve";

export const maxDuration = 120;

const body = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  message: z.string().trim().min(1).max(8000),
  mode: z.enum(["talk", "be_me"]),
});

const HISTORY_LIMIT = 20;
const PER_MINUTE = 10;
const PER_HOUR = 150;

type Event =
  | { type: "meta"; conversationId: string; sources: Source[] }
  | { type: "text"; delta: string }
  | { type: "done"; messageId: string | null }
  | { type: "unavailable"; message: string }
  | { type: "error"; message: string };

export async function POST(req: Request) {
  const auth = await apiAuth();
  if ("error" in auth) return auth.error;
  const { user, ai, supabase } = auth;

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid request");
  const { message, mode } = parsed.data;

  // Rate limit on the user's own message rows.
  const since = (ms: number) => new Date(Date.now() - ms).toISOString();
  const [{ count: lastMin }, { count: lastHour }] = await Promise.all([
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("role", "user").gte("created_at", since(60_000)),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("role", "user").gte("created_at", since(3_600_000)),
  ]);
  if ((lastMin ?? 0) >= PER_MINUTE || (lastHour ?? 0) >= PER_HOUR) return jsonError("You're sending messages too fast. Take a breath and try again shortly.", 429);

  // Conversation (create on first message, keep mode in sync).
  let conversationId = parsed.data.conversationId ?? null;
  if (conversationId) {
    const { data: conv } = await supabase.from("conversations").select("id,mode").eq("id", conversationId).maybeSingle();
    if (!conv) return jsonError("Conversation not found", 404);
    if (conv.mode !== mode) await supabase.from("conversations").update({ mode }).eq("id", conversationId);
  } else {
    const { data: conv, error } = await supabase.from("conversations").insert({ ai_id: ai.id, mode, title: message.slice(0, 60) }).select("id").single();
    if (error) return jsonError(error.message, 500);
    conversationId = conv.id as string;
  }

  const { data: history } = await supabase
    .from("messages").select("role,content").eq("conversation_id", conversationId)
    .order("created_at", { ascending: false }).limit(HISTORY_LIMIT);
  await supabase.from("messages").insert({ conversation_id: conversationId, role: "user", content: message });
  await supabase.from("conversations").update({ mode }).eq("id", conversationId); // bumps updated_at

  const convId = conversationId;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: Event) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      try {
        const [ctx, samples, profile, style] = await Promise.all([
          retrieve(supabase, ai.id, message),
          mode === "be_me" ? styleSamples(supabase, ai.id) : Promise.resolve([]),
          supabase.from("profiles").select("first_name").maybeSingle(),
          supabase.from("style_profiles").select("summary").eq("ai_id", ai.id).maybeSingle(),
        ]);
        send({ type: "meta", conversationId: convId, sources: ctx.sources });

        const userName = profile.data?.first_name || (user.user_metadata?.first_name as string | undefined) || "the user";
        const system = buildSystemPrompt({ base: ai.base, aiName: ai.name, userName, mode: mode as ChatMode, styleSummary: style.data?.summary, styleSamples: samples });

        // Oldest first; merge consecutive same-role turns (e.g. after an unanswered message).
        const turns: { role: "user" | "assistant"; content: string }[] = [];
        for (const m of [...(history ?? [])].reverse()) {
          const last = turns.at(-1);
          if (last && last.role === m.role) last.content += `\n\n${m.content}`;
          else turns.push({ role: m.role as "user" | "assistant", content: m.content });
        }
        while (turns[0]?.role === "assistant") turns.shift();
        const latest = wrapUserMessage(message, ctx);
        if (turns.at(-1)?.role === "user") turns[turns.length - 1].content += `\n\n${latest}`;
        else turns.push({ role: "user", content: latest });

        let text = "";
        await withClaude(async (claude) => {
          const s = claude.beta.messages.stream({
            model: CLAUDE_MODEL,
            max_tokens: 8000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default", // if Claude declines, the API retries on a fallback model
            output_config: { effort: "low" },
            system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
            messages: turns,
          });
          for await (const ev of s) {
            if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
              text += ev.delta.text;
              send({ type: "text", delta: ev.delta.text });
            }
          }
          const final = await s.finalMessage();
          if (final.stop_reason === "refusal" && !text) {
            text = "Sorry, I can't help with that one.";
            send({ type: "text", delta: text });
          }
        });

        const { data: saved } = await supabase
          .from("messages").insert({ conversation_id: convId, role: "assistant", content: text, sources: ctx.sources }).select("id").single();
        send({ type: "done", messageId: saved?.id ?? null });
      } catch (err) {
        if (err instanceof ClaudeUnavailableError) {
          send({ type: "unavailable", message: `${err.message}. I can still search your memories. Here's what I found.` });
        } else {
          console.error("[chat]", err);
          send({ type: "error", message: err instanceof Error ? err.message : "Something went wrong" });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}

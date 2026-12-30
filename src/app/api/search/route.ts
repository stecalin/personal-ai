import { NextResponse } from "next/server";
import { z } from "zod";
import { apiAuth, jsonError } from "@/lib/api/guard";
import { rateLimit } from "@/lib/api/rate-limit";
import { embedQuery, toVector } from "@/lib/embeddings";
import { CATEGORIES } from "@/lib/ingest/limits";
import { likeContains } from "@/lib/text-match";

export const maxDuration = 60;

const params = z.object({
  q: z.string().trim().min(1).max(300),
  category: z.enum(CATEGORIES).optional(),
  source: z.enum(["document", "email", "chat", "journal"]).optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
});

export interface SearchHit {
  id: string; content: string; source: string | null; date: string | null; category: string | null;
  source_type: string | null; platform: string | null; similarity: number | null; exact: boolean;
}

type ChunkRow = { id: string; content: string; metadata: Record<string, unknown> | null; similarity?: number };
const MIN_SIM = 0.25;

/** Memory search: meaning-based (Voyage embeddings) plus exact keyword hits. Free: no Claude. */
export async function GET(req: Request) {
  const auth = await apiAuth();
  if ("error" in auth) return auth.error;
  const { ai, supabase } = auth;
  const url = new URL(req.url);
  const parsed = params.safeParse(Object.fromEntries([...url.searchParams].filter(([, v]) => v !== "")));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid search");
  if (!(await rateLimit(supabase, "search", 30, 60_000))) return jsonError("Searching too fast. Give it a few seconds.", 429);
  const { q, category, source, from, to } = parsed.data;

  // Meaning-based search, if the embedding provider is reachable.
  let semantic: ChunkRow[] = [];
  let facts: { id: string; subject: string; predicate: string; object: string; similarity: number }[] = [];
  let mode: "meaning" | "keyword" = "meaning";
  try {
    const embedding = toVector(await embedQuery(q));
    const [c, f] = await Promise.all([
      supabase.rpc("match_memory_chunks", { query_embedding: embedding, target_ai: ai.id, match_count: 40 }),
      supabase.rpc("match_facts", { query_embedding: embedding, target_ai: ai.id, match_count: 12 }),
    ]);
    semantic = ((c.data ?? []) as ChunkRow[]).filter((r) => (r.similarity ?? 0) >= MIN_SIM);
    facts = ((f.data ?? []) as typeof facts).filter((r) => r.similarity >= 0.35);
  } catch (err) {
    console.error("[search] embeddings unavailable, falling back to keywords:", err instanceof Error ? err.message : err);
    mode = "keyword";
  }

  // Exact keyword hits (always: catches names and rare words embeddings can miss).
  const words = q.split(/\s+/).filter((w) => w.length >= 2).slice(0, 6);
  const [{ data: kw }, { data: people }, kwFacts] = await Promise.all([
    supabase.from("memory_chunks").select("id,content,metadata").eq("ai_id", ai.id).eq("for_knowledge", true)
      .ilike("content", likeContains(q)).order("created_at", { ascending: false }).limit(30),
    supabase.from("people").select("id,name,relation,mentions").eq("ai_id", ai.id).eq("hidden", false)
      .or(words.map((w) => `name.ilike.${likeContains(w)}`).join(",") || `name.ilike.${likeContains(q)}`).order("mentions", { ascending: false }).limit(6),
    mode === "keyword"
      ? supabase.from("facts").select("id,subject,predicate,object").eq("ai_id", ai.id)
        .or(`subject.ilike.${likeContains(q)},predicate.ilike.${likeContains(q)},object.ilike.${likeContains(q)}`).limit(12)
      : Promise.resolve({ data: null }),
  ]);
  if (kwFacts.data) facts = kwFacts.data.map((f) => ({ ...f, similarity: 1 }));

  const exactIds = new Set((kw ?? []).map((r) => r.id));
  const merged = new Map<string, SearchHit>();
  const toHit = (r: ChunkRow): SearchHit => {
    const m = r.metadata ?? {};
    return {
      id: r.id, content: r.content, similarity: r.similarity ?? null, exact: exactIds.has(r.id),
      source: (m.thread as string) || (m.subject as string) || (m.source as string) || null,
      date: (m.date as string) || (m.last_date as string) || null,
      category: (m.category as string) || null, source_type: (m.source_type as string) || null, platform: (m.platform as string) || null,
    };
  };
  for (const r of semantic) merged.set(r.id, toHit(r));
  for (const r of (kw ?? []) as ChunkRow[]) if (!merged.has(r.id)) merged.set(r.id, toHit(r));

  const inRange = (d: string | null) => {
    if (!from && !to) return true;
    const t = d ? new Date(d).getTime() : NaN;
    if (Number.isNaN(t)) return false;
    return (!from || t >= new Date(from).getTime()) && (!to || t <= new Date(to).getTime() + 86_400_000);
  };
  const memories = [...merged.values()]
    .filter((h) => (!category || h.category === category) && (!source || h.source_type === source) && inRange(h.date))
    // Exact matches get a boost so typed names come first.
    .sort((a, b) => ((b.similarity ?? 0.5) + (b.exact ? 0.15 : 0)) - ((a.similarity ?? 0.5) + (a.exact ? 0.15 : 0)))
    .slice(0, 40);

  return NextResponse.json({ mode, memories, facts, people: people ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

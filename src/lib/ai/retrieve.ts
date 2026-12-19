import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { embedQuery, toVector } from "@/lib/embeddings";

export interface Source {
  kind: "memory" | "fact";
  id: string;
  label: string;
  snippet: string;
  similarity: number;
}

const MIN_CHUNK_SIM = 0.3;
const MIN_FACT_SIM = 0.35;

/** Retrieves the most relevant memories + facts. Uses the caller's RLS client, so only the user's rows are visible. */
export async function retrieve(supabase: SupabaseClient, aiId: string, query: string) {
  const embedding = toVector(await embedQuery(query));
  const [chunks, facts] = await Promise.all([
    supabase.rpc("match_memory_chunks", { query_embedding: embedding, target_ai: aiId, match_count: 8 }),
    supabase.rpc("match_facts", { query_embedding: embedding, target_ai: aiId, match_count: 10 }),
  ]);
  if (chunks.error) throw new Error(`Memory search failed: ${chunks.error.message}`);
  if (facts.error) throw new Error(`Fact search failed: ${facts.error.message}`);

  type ChunkHit = { id: string; content: string; metadata: Record<string, unknown>; similarity: number };
  type FactHit = { id: string; subject: string; predicate: string; object: string; similarity: number };
  const memoryHits = ((chunks.data ?? []) as ChunkHit[]).filter((c) => c.similarity >= MIN_CHUNK_SIM);
  const factHits = ((facts.data ?? []) as FactHit[]).filter((f) => f.similarity >= MIN_FACT_SIM);

  const sources: Source[] = [
    ...factHits.map((f) => ({ kind: "fact" as const, id: f.id, label: "Fact", snippet: `${f.subject} ${f.predicate} ${f.object}`, similarity: f.similarity })),
    ...memoryHits.map((c) => ({
      kind: "memory" as const,
      id: c.id,
      label: String(c.metadata?.subject || c.metadata?.source || "Memory"),
      snippet: c.content.slice(0, 280),
      similarity: c.similarity,
    })),
  ];
  return { memories: memoryHits, facts: factHits, sources };
}

/** A few of the user's own writing samples, used by "Be me" until a style profile exists. */
export async function styleSamples(supabase: SupabaseClient, aiId: string, n = 3) {
  const { data } = await supabase
    .from("memory_chunks")
    .select("content")
    .eq("ai_id", aiId)
    .eq("is_style_sample", true)
    .order("created_at", { ascending: false })
    .limit(n);
  return (data ?? []).map((d) => d.content.slice(0, 1200));
}

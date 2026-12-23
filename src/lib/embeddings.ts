import "server-only";
import { serverEnv } from "@/lib/env";

/** Every provider must return vectors of this size (matches vector(1024) in the DB). */
export const EMBEDDING_DIMS = 1024;

export type InputType = "document" | "query";

export interface EmbeddingProvider {
  name: string;
  /** Max approximate tokens per request (keeps free-tier rate limits happy). */
  maxBatchTokens: number;
  embed(texts: string[], inputType: InputType, retries?: number): Promise<number[][]>;
}

const approxTokens = (s: string) => Math.ceil(s.length / 4);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function postWithRetry(url: string, key: string, body: unknown, retries = 6): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return res;
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= retries) {
      throw new Error(`Embedding request failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    }
    // Free tiers allow only a few requests per minute: honour Retry-After, else back off ~20s+.
    const after = Number(res.headers.get("retry-after"));
    await sleep(after > 0 ? after * 1000 : 20_000 + attempt * 5_000);
  }
}

const voyage: EmbeddingProvider = {
  name: "voyage",
  maxBatchTokens: 8_000, // accounts without a payment method: ~10K tokens/min
  async embed(texts, inputType, retries = 6) {
    const key = serverEnv().VOYAGE_API_KEY;
    if (!key) throw new Error("VOYAGE_API_KEY is not set");
    const res = await postWithRetry("https://api.voyageai.com/v1/embeddings", key, {
      input: texts,
      model: "voyage-3.5",
      input_type: inputType,
      output_dimension: EMBEDDING_DIMS,
    }, retries);
    const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
    return json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  },
};

const openai: EmbeddingProvider = {
  name: "openai",
  maxBatchTokens: 100_000,
  async embed(texts, _inputType, retries = 6) {
    const key = serverEnv().OPENAI_API_KEY;
    if (!key) throw new Error("OPENAI_API_KEY is not set");
    const res = await postWithRetry("https://api.openai.com/v1/embeddings", key, {
      input: texts,
      model: "text-embedding-3-small",
      dimensions: EMBEDDING_DIMS,
    }, retries);
    const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
    return json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  },
};

export function getEmbeddingProvider(): EmbeddingProvider {
  return serverEnv().EMBEDDINGS_PROVIDER === "openai" ? openai : voyage;
}

/** Splits texts into token-bounded batches and embeds them, reporting progress after each batch. */
export async function embedAll(
  texts: string[],
  inputType: InputType,
  onBatch?: (done: number, vectors: number[][], start: number) => Promise<void>,
): Promise<number[][]> {
  const provider = getEmbeddingProvider();
  const out: number[][] = [];
  let i = 0;
  while (i < texts.length) {
    const start = i;
    let tokens = 0;
    const batch: string[] = [];
    while (i < texts.length && batch.length < 128 && (batch.length === 0 || tokens + approxTokens(texts[i]) <= provider.maxBatchTokens)) {
      tokens += approxTokens(texts[i]);
      batch.push(texts[i++]);
    }
    const vectors = await provider.embed(batch, inputType);
    out.push(...vectors);
    await onBatch?.(i, vectors, start);
  }
  return out;
}

export async function embedQuery(text: string): Promise<number[]> {
  const [v] = await getEmbeddingProvider().embed([text], "query", 2); // someone is waiting: fail fast
  return v;
}

/** pgvector literal for inserts/RPC args. */
export const toVector = (v: number[]) => `[${v.join(",")}]`;

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Durable per-user limiter backed by the rate_limits table (see migration 6). Fails open on DB errors. */
export async function rateLimit(supabase: SupabaseClient, bucket: string, limit: number, windowMs: number): Promise<boolean> {
  const { data, error } = await supabase.rpc("check_rate_limit", { bucket_name: bucket, max_hits: limit, window_seconds: Math.ceil(windowMs / 1000) });
  if (error) { console.error("[rate-limit]", error.message); return true; }
  return data === true;
}

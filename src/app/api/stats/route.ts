import { NextResponse } from "next/server";
import { apiAuth, jsonError } from "@/lib/api/guard";
import { rateLimit } from "@/lib/api/rate-limit";

export async function GET() {
  const auth = await apiAuth();
  if ("error" in auth) return auth.error;
  if (!(await rateLimit(auth.supabase, "stats", 60, 60_000))) return jsonError("Too many requests", 429);
  const { data, error } = await auth.supabase.rpc("growth_stats", { target_ai: auth.ai.id });
  if (error) return jsonError(error.message, 500);
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}

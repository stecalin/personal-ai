import "server-only";
import { NextResponse } from "next/server";
import { getAI, getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { UPLOADS_PER_HOUR } from "@/lib/ingest/limits";

export const jsonError = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Signed-in user with an AI, or an error response. */
export async function apiAuth() {
  const user = await getUser();
  if (!user) return { error: jsonError("Not signed in", 401) } as const;
  const ai = await getAI();
  if (!ai) return { error: jsonError("Create your AI first", 403) } as const;
  return { user, ai, supabase: await createClient() } as const;
}

/** Simple per-user limit using the uploads table itself. */
export async function uploadRateLimited(supabase: Awaited<ReturnType<typeof createClient>>) {
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await supabase.from("uploads").select("id", { count: "exact", head: true }).gte("created_at", since);
  return (count ?? 0) >= UPLOADS_PER_HOUR;
}

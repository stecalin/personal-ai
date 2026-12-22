import { apiAuth, jsonError } from "@/lib/api/guard";
import { rateLimit } from "@/lib/api/rate-limit";
import { buildExport } from "@/lib/data-admin";

export const maxDuration = 120;

export async function GET() {
  const auth = await apiAuth();
  if ("error" in auth) return auth.error;
  if (!(await rateLimit(auth.supabase, "export", 3, 3_600_000))) return jsonError("You can export 3 times an hour.", 429);
  const zip = await buildExport(auth.supabase, auth.user.id);
  const name = `myai-export-${new Date().toISOString().slice(0, 10)}.zip`;
  return new Response(zip as BodyInit, {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}

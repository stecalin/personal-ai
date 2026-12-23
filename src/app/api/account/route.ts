import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api/guard";
import { getAI, getUser } from "@/lib/auth";
import { rateLimit } from "@/lib/api/rate-limit";
import { deleteEverything } from "@/lib/data-admin";
import { createAdminClient, createClient } from "@/lib/supabase/server";

/** DELETE my AI and all data. Requires typing the AI's name exactly. */
export async function DELETE(req: Request) {
  const user = await getUser();
  if (!user) return jsonError("Not signed in", 401);
  const [ai, supabase] = await Promise.all([getAI(), createClient()]);
  const auth = { user, supabase };
  // Without an AI yet, the confirmation word is "DELETE".
  const word = ai?.name ?? "DELETE";
  if (!(await rateLimit(auth.supabase, "account_delete", 5, 3_600_000))) return jsonError("Too many attempts. Try again later.", 429);
  const parsed = z.object({ confirm: z.string() }).safeParse(await req.json().catch(() => null));
  if (!parsed.success || parsed.data.confirm.trim() !== word) return jsonError(`Type "${word}" to confirm`);
  try {
    await deleteEverything(createAdminClient(), auth.user.id);
  } catch (err) {
    return jsonError(err instanceof Error ? err.message : "Delete failed", 500);
  }
  await auth.supabase.auth.signOut().catch(() => {});
  return NextResponse.json({ ok: true });
}

"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAI } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { likeContains, likeExact } from "@/lib/text-match";
import { MENTIONS_PAGE, PERSON_COLUMNS, type Person } from "./types";

const uuid = z.string().uuid();
const name = z.string().trim().min(1, "Give them a name").max(80);
const relation = z.string().trim().max(40).nullable();

export async function addPerson(input: { name: string; relation?: string | null }) {
  const p = z.object({ name, relation: relation.optional() }).safeParse(input);
  if (!p.success) return { error: p.error.issues[0].message };
  const { ai } = await requireAI();
  const supabase = await createClient();
  const { data, error } = await supabase.from("people").insert({ ai_id: ai.id, name: p.data.name, relation: p.data.relation || null }).select("id").single();
  if (error) return { error: error.code === "23505" ? "That person is already here." : error.message };
  revalidatePath("/people");
  return { id: data.id as string };
}

const patchSchema = z.object({
  name: name.optional(),
  relation: relation.optional(),
  note: z.string().trim().max(1000).nullable().optional(),
  aliases: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  hidden: z.boolean().optional(),
});

export async function updatePerson(id: string, patch: z.input<typeof patchSchema>) {
  const p = patchSchema.safeParse(patch);
  if (!uuid.safeParse(id).success || !p.success) return { error: p.success ? "Invalid person" : p.error.issues[0].message };
  await requireAI();
  const supabase = await createClient();
  const data = { ...p.data, ...(p.data.relation !== undefined ? { relation: p.data.relation || null } : {}), ...(p.data.note !== undefined ? { note: p.data.note || null } : {}) };
  const { error } = await supabase.from("people").update(data).eq("id", id);
  if (error) return { error: error.code === "23505" ? "Someone already has that name. Use Merge instead." : error.message };
  revalidatePath("/people");
  return {};
}

export async function deletePerson(id: string) {
  if (!uuid.safeParse(id).success) return { error: "Invalid person" };
  await requireAI();
  const supabase = await createClient();
  const { error } = await supabase.from("people").delete().eq("id", id);
  revalidatePath("/people");
  return error ? { error: error.message } : {};
}

/** Folds `fromId` into `intoId`: its name becomes an alias, counts add up, then it's removed. */
export async function mergePeople(fromId: string, intoId: string) {
  if (!uuid.safeParse(fromId).success || !uuid.safeParse(intoId).success || fromId === intoId) return { error: "Pick someone else" };
  const { user } = await requireAI();
  const supabase = await createClient();
  const { data: both } = await supabase.from("people").select(PERSON_COLUMNS).in("id", [fromId, intoId]);
  const from = both?.find((p) => p.id === fromId) as Person | undefined;
  const into = both?.find((p) => p.id === intoId) as Person | undefined;
  if (!from || !into) return { error: "Not found" };
  const uniq = (xs: string[]) => [...new Map(xs.map((x) => [x.toLowerCase(), x])).values()];
  const min = (a: string | null, b: string | null) => (!a ? b : !b ? a : a < b ? a : b);
  const max = (a: string | null, b: string | null) => (!a ? b : !b ? a : a > b ? a : b);
  const admin = createAdminClient(); // mentions/platforms are server-maintained
  const { error } = await admin.from("people").update({
    aliases: uniq([...into.aliases, from.name, ...from.aliases]).filter((a) => a.toLowerCase() !== into.name.toLowerCase()).slice(0, 20),
    mentions: into.mentions + from.mentions,
    first_seen: min(into.first_seen, from.first_seen),
    last_seen: max(into.last_seen, from.last_seen),
    platforms: uniq([...into.platforms, ...from.platforms]),
    categories: uniq([...into.categories, ...from.categories]),
    relation: into.relation ?? from.relation,
    note: into.note ?? from.note,
  }).eq("id", intoId).eq("user_id", user.id);
  if (error) return { error: error.message };
  await admin.from("people").delete().eq("id", fromId).eq("user_id", user.id);
  revalidatePath("/people");
  return { id: intoId };
}

export interface Mention { id: string; content: string; source: string | null; date: string | null }

/** Memories that mention this person (by name or alias). */
export async function listMentions(personId: string, offset = 0): Promise<Mention[]> {
  if (!uuid.safeParse(personId).success) return [];
  const { ai } = await requireAI();
  const supabase = await createClient();
  const { data: p } = await supabase.from("people").select("name,aliases").eq("id", personId).maybeSingle();
  if (!p) return [];
  const terms = [p.name as string, ...((p.aliases as string[]) ?? [])].filter((t) => t.trim().length >= 2).slice(0, 10);
  if (!terms.length) return [];
  const { data } = await supabase.from("memory_chunks").select("id,content,metadata")
    .eq("ai_id", ai.id).eq("for_knowledge", true)
    .or(terms.map((t) => `content.ilike.${likeContains(t)}`).join(","))
    .order("created_at", { ascending: false }).range(offset, offset + MENTIONS_PAGE - 1);
  return (data ?? []).map((c) => {
    const m = (c.metadata ?? {}) as Record<string, unknown>;
    return { id: c.id, content: c.content, source: (m.thread as string) || (m.source as string) || null, date: (m.date as string) || null };
  });
}

export async function listFactsAbout(personId: string) {
  if (!uuid.safeParse(personId).success) return [];
  const { ai } = await requireAI();
  const supabase = await createClient();
  const { data: p } = await supabase.from("people").select("name,aliases").eq("id", personId).maybeSingle();
  if (!p) return [];
  const terms = [p.name as string, ...((p.aliases as string[]) ?? [])].filter((t) => likeExact(t)).slice(0, 10);
  if (!terms.length) return [];
  const { data } = await supabase.from("facts").select("id,subject,predicate,object,category").eq("ai_id", ai.id)
    .or(terms.flatMap((t) => [`subject.ilike.${likeExact(t)}`, `object.ilike.${likeExact(t)}`]).join(","))
    .order("created_at", { ascending: false }).limit(40);
  return data ?? [];
}

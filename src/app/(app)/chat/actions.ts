"use server";
import { z } from "zod";
import { requireAI } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const id = z.string().uuid();

export async function setPinned(conversationId: string, pinned: boolean) {
  if (!id.safeParse(conversationId).success) return { error: "Invalid chat" };
  await requireAI();
  const supabase = await createClient();
  const pinned_at = pinned ? new Date().toISOString() : null;
  const { error } = await supabase.from("conversations").update({ pinned_at }).eq("id", conversationId);
  return error ? { error: error.message } : { pinned_at };
}

export async function renameChat(conversationId: string, title: string) {
  const t = title.trim().slice(0, 80);
  if (!id.safeParse(conversationId).success || !t) return { error: "Give the chat a name" };
  await requireAI();
  const supabase = await createClient();
  const { error } = await supabase.from("conversations").update({ title: t }).eq("id", conversationId);
  return error ? { error: error.message } : { title: t };
}

/** Deletes a chat and (by cascade) its messages and ratings. */
export async function deleteChat(conversationId: string) {
  if (!id.safeParse(conversationId).success) return { error: "Invalid chat" };
  await requireAI();
  const supabase = await createClient();
  const { error } = await supabase.from("conversations").delete().eq("id", conversationId);
  return error ? { error: error.message } : {};
}

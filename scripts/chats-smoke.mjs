import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const email = `pin-${Date.now()}@example.com`, password = "test-password-123";
const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
const c = createClient(url, anon, { auth: { persistSession: false } });
await c.auth.signInWithPassword({ email, password });
const ok = (l, v) => console.log(v ? "PASS" : "FAIL", l);
try {
  const { data: ai } = await c.from("ais").insert({ user_id: u.user.id, name: "T", consent_at: new Date().toISOString() }).select().single();
  const { data: conv } = await c.from("conversations").insert({ ai_id: ai.id, title: "hello" }).select().single();
  await c.from("messages").insert({ conversation_id: conv.id, role: "user", content: "hi" });
  const p = await c.from("conversations").update({ pinned_at: new Date().toISOString() }).eq("id", conv.id).select("pinned_at").single();
  ok("pin", !p.error && p.data.pinned_at);
  const r = await c.from("conversations").update({ title: "renamed" }).eq("id", conv.id).select("title").single();
  ok("rename", r.data?.title === "renamed");
  const o = await c.from("conversations").select("id").order("pinned_at", { ascending: false, nullsFirst: false }).order("updated_at", { ascending: false });
  ok("sorted list", !o.error && o.data.length === 1);
  const d = await c.from("conversations").delete().eq("id", conv.id);
  const { count } = await admin.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", conv.id);
  ok("delete cascades messages", !d.error && count === 0);
} finally { await admin.auth.admin.deleteUser(u.user.id); }

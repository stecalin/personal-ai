import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const mk = async (tag) => {
  const email = `rls-${tag}-${Date.now()}@example.com`, password = "test-password-123";
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { first_name: tag } });
  if (error) throw error;
  const c = createClient(url, anon, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email, password });
  return { id: data.user.id, c };
};
const a = await mk("A"), b = await mk("B");
const check = (label, ok) => console.log(`${ok ? "PASS" : "FAIL"} ${label}`);
try {
  const { data: aiA, error } = await a.c.from("ais").insert({ user_id: a.id, name: "AAI", consent_at: new Date().toISOString() }).select().single();
  check("A creates own AI", !error && aiA);
  const { data: prof } = await a.c.from("profiles").select("first_name").single();
  check("profile trigger copied first name", prof?.first_name === "A");
  const { data: seen } = await b.c.from("ais").select("*");
  check("B cannot read A's AI", seen.length === 0);
  const { error: e2 } = await b.c.from("ais").insert({ user_id: a.id, name: "evil", consent_at: new Date().toISOString() });
  check("B cannot insert as A", !!e2);
  const { data: aiB } = await b.c.from("ais").insert({ user_id: b.id, name: "BAI", consent_at: new Date().toISOString() }).select().single();
  const { error: e3 } = await b.c.from("growth_events").insert({ ai_id: aiA.id, type: "x", title: "x" });
  check("B cannot attach rows to A's AI", !!e3);
  const { data: upd } = await b.c.from("ais").update({ name: "hacked" }).eq("id", aiA.id).select();
  check("B cannot update A's AI", (upd ?? []).length === 0);
  const { error: e4 } = await a.c.from("ais").update({ xp: 9999 }).eq("id", aiA.id);
  check("A cannot set own XP", !!e4);
  const { error: e5 } = await a.c.from("ais").update({ base: "math" }).eq("id", aiA.id);
  check("A can change own base", !e5);
  const { data: anonSeen } = await createClient(url, anon).from("ais").select("*");
  check("anon sees nothing", (anonSeen ?? []).length === 0);
  const { error: e6 } = await b.c.storage.from("uploads").upload(`${a.id}/x.txt`, new Blob(["x"]));
  check("B cannot upload into A's folder", !!e6);
  void aiB;
} finally {
  await admin.auth.admin.deleteUser(a.id); await admin.auth.admin.deleteUser(b.id);
  console.log("cleaned up test users");
}

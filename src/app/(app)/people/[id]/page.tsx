import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAI } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { listFactsAbout, listMentions } from "../actions";
import { PERSON_COLUMNS, type Person } from "../types";
import { PersonView } from "./person-view";

export async function generateMetadata({ params }: PageProps<"/people/[id]">) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("people").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ?? "Person" };
}

export default async function PersonPage({ params }: PageProps<"/people/[id]">) {
  const { id } = await params;
  const { ai } = await requireAI();
  const supabase = await createClient();
  const [{ data: person }, { data: others }] = await Promise.all([
    supabase.from("people").select(PERSON_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("people").select("id,name").eq("ai_id", ai.id).neq("id", id).order("name").limit(500),
  ]);
  if (!person) notFound();
  const [mentions, facts] = await Promise.all([listMentions(id), listFactsAbout(id)]);
  return (
    <div className="space-y-6 pt-4">
      <Link href="/people" className="text-sm text-muted-foreground hover:text-foreground">← People</Link>
      <PersonView person={person as Person} others={others ?? []} initialMentions={mentions} facts={facts} aiName={ai.name} />
    </div>
  );
}

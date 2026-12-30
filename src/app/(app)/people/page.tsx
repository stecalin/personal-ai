export const metadata = { title: "People" };
import { requireAI } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PeopleGrid } from "./people-grid";
import { PERSON_COLUMNS, type Person } from "./types";

export default async function PeoplePage() {
  const { ai } = await requireAI();
  const supabase = await createClient();
  const { data } = await supabase.from("people").select(PERSON_COLUMNS).eq("ai_id", ai.id)
    .order("mentions", { ascending: false }).order("last_seen", { ascending: false, nullsFirst: false }).limit(500);
  return (
    <div className="space-y-6 pt-4">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">People</h1>
        <p className="mt-1 text-sm text-muted-foreground">Everyone {ai.name} has met in your chats, emails and journals.</p>
      </div>
      <PeopleGrid initial={(data ?? []) as Person[]} />
    </div>
  );
}

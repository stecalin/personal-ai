export const metadata = { title: "Feed" };
import { requireAI } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FeedClient } from "./feed-client";
import type { UploadRow } from "./types";

export default async function FeedPage() {
  const { user, ai } = await requireAI();
  const supabase = await createClient();
  const { data } = await supabase
    .from("uploads")
    .select("id,kind,filename,size_bytes,category,source_type,use_for_knowledge,use_for_style,status,error,stats,created_at,ingestion_jobs(status,step,progress,error)")
    .order("created_at", { ascending: false })
    .limit(100);
  const uploads: UploadRow[] = (data ?? []).map(({ ingestion_jobs, ...u }) => ({ ...u, job: (ingestion_jobs as UploadRow["job"][])?.[0] ?? null }) as UploadRow);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Feed {ai.name}</h1>
        <p className="text-muted-foreground">Upload your writing, emails, chats and memories. Only you can see them.</p>
      </div>
      <FeedClient userId={user.id} defaultAliases={user.email ?? ""} initial={uploads} />
    </div>
  );
}
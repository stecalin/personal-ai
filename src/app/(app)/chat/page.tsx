export const metadata = { title: "Chat" };
import { requireAI } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ChatClient, type ChatMessage } from "./chat-client";
import { ChatSidebar, type ChatSummary } from "./chat-sidebar";

export default async function ChatPage({ searchParams }: PageProps<"/chat">) {
  const { ai } = await requireAI();
  const { c, q } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("conversations").select("id,title,mode,pinned_at,updated_at")
    .order("pinned_at", { ascending: false, nullsFirst: false }).order("updated_at", { ascending: false }).limit(100);
  const convs = (data ?? []) as ChatSummary[];
  const current = typeof c === "string" ? convs.find((x) => x.id === c) : undefined;
  let messages: ChatMessage[] = [];
  if (current) {
    const { data: msgs } = await supabase.from("messages").select("id,role,content,sources").eq("conversation_id", current.id).order("created_at").limit(200);
    messages = (msgs ?? []) as ChatMessage[];
  }
  return (
    <div className="grid gap-4 pt-4 md:grid-cols-[240px_1fr] md:gap-8">
      <ChatSidebar initial={convs} />
      <ChatClient key={current?.id ?? "new"} aiName={ai.name} aiAvatar={ai.avatar} conversationId={current?.id ?? null}
        initialMode={(current?.mode as "talk" | "be_me") ?? "talk"} initialMessages={messages}
        initialInput={!current && typeof q === "string" ? q.slice(0, 500) : ""} />
    </div>
  );
}

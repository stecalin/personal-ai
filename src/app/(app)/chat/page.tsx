export const metadata = { title: "Chat" };
import Link from "next/link";
import { requireAI } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { ChatClient, type ChatMessage } from "./chat-client";

export default async function ChatPage({ searchParams }: PageProps<"/chat">) {
  const { ai } = await requireAI();
  const { c } = await searchParams;
  const supabase = await createClient();
  const { data: convs } = await supabase.from("conversations").select("id,title,mode").order("updated_at", { ascending: false }).limit(50);
  const current = typeof c === "string" ? convs?.find((x) => x.id === c) : undefined;
  let messages: ChatMessage[] = [];
  if (current) {
    const { data } = await supabase.from("messages").select("id,role,content,sources").eq("conversation_id", current.id).order("created_at").limit(200);
    messages = (data ?? []) as ChatMessage[];
  }
  return (
    <div className="grid gap-8 pt-4 md:grid-cols-[180px_1fr]">
      <aside className="hidden space-y-1 md:block">
        <Link href="/chat" className="block pb-3 text-sm font-medium">+ New chat</Link>
        {(convs ?? []).map((x) => (
          <Link key={x.id} href={`/chat?c=${x.id}`}
            className={cn("block truncate text-sm transition hover:text-foreground", x.id === current?.id ? "text-foreground" : "text-muted-foreground")}>
            {x.title}
          </Link>
        ))}
      </aside>
      {!!convs?.length && (
        <details className="md:hidden">
          <summary className="cursor-pointer text-sm text-muted-foreground">Your chats ({convs.length})</summary>
          <div className="mt-2 space-y-1.5 border-l pl-3">
            {convs.map((x) => (
              <Link key={x.id} href={`/chat?c=${x.id}`} className={cn("block truncate text-sm", x.id === current?.id ? "text-foreground" : "text-muted-foreground")}>{x.title}</Link>
            ))}
          </div>
        </details>
      )}
      <ChatClient key={current?.id ?? "new"} aiName={ai.name} aiAvatar={ai.avatar} conversationId={current?.id ?? null}
        initialMode={(current?.mode as "talk" | "be_me") ?? "talk"} initialMessages={messages} />
    </div>
  );
}
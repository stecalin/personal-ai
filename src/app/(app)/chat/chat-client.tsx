"use client";
import { useEffect, useRef, useState } from "react";
import { AIAvatar } from "@/components/ai/ai-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Markdown } from "./markdown";
import { CHAT_EVENT, type ChatEventDetail } from "./chat-sidebar";

interface Source { kind: "memory" | "fact"; id: string; label: string; snippet: string; similarity: number }
export interface ChatMessage { id: string; role: "user" | "assistant"; content: string; sources?: Source[]; notice?: string; streaming?: boolean }
type Mode = "talk" | "be_me";

export function ChatClient({ aiName, aiAvatar, conversationId, initialMode, initialMessages, initialInput = "" }: {
  aiName: string; aiAvatar: string; conversationId: string | null; initialMode: Mode; initialMessages: ChatMessage[]; initialInput?: string;
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [convId, setConvId] = useState(conversationId);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [input, setInput] = useState(initialInput);
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages]);

  const patchLast = (patch: (m: ChatMessage) => Partial<ChatMessage>) =>
    setMessages((list) => list.map((m, i) => (i === list.length - 1 ? { ...m, ...patch(m) } : m)));

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setBusy(true);
    setMessages((l) => [...l, { id: crypto.randomUUID(), role: "user", content: text }, { id: crypto.randomUUID(), role: "assistant", content: "", streaming: true }]);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: convId, message: text, mode }),
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({}));
        patchLast(() => ({ notice: err.error ?? "Something went wrong", streaming: false }));
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.type === "meta") {
            if (!convId) { setConvId(ev.conversationId); window.history.replaceState(null, "", `/chat?c=${ev.conversationId}`); }
            window.dispatchEvent(new CustomEvent<ChatEventDetail>(CHAT_EVENT, { detail: { id: ev.conversationId, title: text.slice(0, 60) } }));
            patchLast(() => ({ sources: ev.sources }));
          } else if (ev.type === "text") patchLast((m) => ({ content: m.content + ev.delta }));
          else if (ev.type === "unavailable" || ev.type === "error") patchLast(() => ({ notice: ev.message }));
          else if (ev.type === "done" && ev.messageId) patchLast(() => ({ id: ev.messageId }));
        }
      }
    } catch {
      patchLast(() => ({ notice: "Connection lost. Try again." }));
    } finally {
      patchLast(() => ({ streaming: false }));
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[70vh] flex-col">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div className="flex rounded-full border p-0.5 text-sm" role="radiogroup" aria-label="Mode">
          {([["talk", "Talk to me"], ["be_me", "Be me"]] as const).map(([m, label]) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
              className={cn("rounded-full px-3 py-1 transition", mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 space-y-8">
        {messages.length === 0 && (
          <div className="space-y-3 pt-10 text-center">
            <AIAvatar avatar={aiAvatar} className="mx-auto size-12 text-2xl" />
            <p className="text-muted-foreground">
              {mode === "talk" ? `Ask ${aiName} anything about your life, or for help.` : `${aiName} will reply as you, in your voice.`}
            </p>
          </div>
        )}
        {messages.map((m) => (m.role === "user" ? (
          <div key={m.id} className="flex justify-end">
            <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-muted px-4 py-2.5">{m.content}</div>
          </div>
        ) : (
          <div key={m.id} className="flex gap-3">
            <AIAvatar avatar={aiAvatar} className="size-7 shrink-0 text-sm" />
            <div className="min-w-0 flex-1 space-y-2">
              {m.content ? <Markdown>{m.content}</Markdown> : m.streaming && !m.notice ? <p className="animate-pulse text-muted-foreground">Thinking…</p> : null}
              {m.notice && <p className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm">{m.notice}</p>}
              {!!m.sources?.length && <Sources sources={m.sources} open={!!m.notice} />}
              {!m.streaming && m.content && !m.notice && <Rate messageId={m.id} />}
            </div>
          </div>
        )))}
        <div ref={bottom} />
      </div>

      <form className="sticky bottom-16 mt-8 bg-background pb-2 pt-3 md:bottom-0" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <div className="flex items-end gap-2 rounded-2xl border bg-card p-2">
          <Textarea value={input} onChange={(e) => setInput(e.target.value)} rows={1} maxLength={8000}
            placeholder={mode === "talk" ? `Message ${aiName}…` : "Ask something, they'll answer as you…"}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            className="max-h-40 min-h-9 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0" />
          <Button type="submit" size="sm" disabled={busy || !input.trim()}>Send</Button>
        </div>
      </form>
    </div>
  );
}

function Sources({ sources, open }: { sources: Source[]; open: boolean }) {
  return (
    <details open={open} className="group text-sm">
      <summary className="cursor-pointer list-none text-xs text-muted-foreground hover:text-foreground">
        What I remembered ({sources.length}) <span className="inline-block transition group-open:rotate-90">›</span>
      </summary>
      <ul className="mt-2 space-y-2 border-l pl-3">
        {sources.map((s) => (
          <li key={s.id} className="text-muted-foreground">
            <span className="text-xs text-foreground">{s.kind === "fact" ? "Fact" : s.label}</span>
            <span className="ml-2 text-xs">{Math.round(s.similarity * 100)}% match</span>
            <p className="line-clamp-3">{s.snippet}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Rate({ messageId }: { messageId: string }) {
  const [rating, setRating] = useState<1 | -1 | null>(null);
  // Only saved messages (uuid ids from the server) can be rated.
  if (!/^[0-9a-f-]{36}$/.test(messageId)) return null;
  const rate = (r: 1 | -1) => {
    setRating(r);
    fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "chat", rating: r, messageId }) });
  };
  return (
    <div className="flex gap-1">
      {([1, -1] as const).map((r) => (
        <button key={r} type="button" aria-label={r === 1 ? "Good answer" : "Bad answer"} onClick={() => rate(r)}
          className={cn("rounded px-1.5 text-sm transition", rating === r ? "bg-muted opacity-100" : "opacity-40 hover:opacity-100")}>
          {r === 1 ? "👍" : "👎"}
        </button>
      ))}
    </div>
  );
}

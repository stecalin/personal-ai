"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { MessageSquare, MoreHorizontal, PanelLeft, Pencil, Pin, PinOff, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { deleteChat, renameChat, setPinned } from "./actions";

export interface ChatSummary { id: string; title: string; mode: string; pinned_at: string | null; updated_at: string }

/** Events from the chat window so the sidebar updates without a reload. */
export const CHAT_EVENT = "myai:chat";
export type ChatEventDetail = { id: string; title?: string };

const byRecent = (a: ChatSummary, b: ChatSummary) => b.updated_at.localeCompare(a.updated_at);
const byPinned = (a: ChatSummary, b: ChatSummary) => (b.pinned_at ?? "").localeCompare(a.pinned_at ?? "");

export function ChatSidebar({ initial }: { initial: ChatSummary[] }) {
  const [chats, setChats] = useState(initial);
  const [seed, setSeed] = useState(initial);
  if (seed !== initial) { setSeed(initial); setChats(initial); } // fresh list from the server after navigation
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = (e: Event) => {
      const { id, title } = (e as CustomEvent<ChatEventDetail>).detail;
      const now = new Date().toISOString();
      setChats((list) => list.some((c) => c.id === id)
        ? list.map((c) => (c.id === id ? { ...c, updated_at: now } : c))
        : [{ id, title: title ?? "New chat", mode: "talk", pinned_at: null, updated_at: now }, ...list]);
    };
    window.addEventListener(CHAT_EVENT, on);
    return () => window.removeEventListener(CHAT_EVENT, on);
  }, []);

  const list = <ChatList chats={chats} setChats={setChats} onNavigate={() => setOpen(false)} />;
  return (
    <>
      <aside className="sticky top-4 hidden h-[calc(100vh-9rem)] min-h-[420px] flex-col overflow-hidden rounded-2xl border bg-card md:flex">
        {list}
      </aside>
      <div className="md:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground">
            <PanelLeft className="size-4" /> Chats
          </SheetTrigger>
          <SheetContent side="left" className="w-[85%] max-w-xs gap-0 p-0">
            <SheetTitle className="sr-only">Your chats</SheetTitle>
            {list}
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

function ChatList({ chats, setChats, onNavigate }: {
  chats: ChatSummary[]; setChats: React.Dispatch<React.SetStateAction<ChatSummary[]>>; onNavigate: () => void;
}) {
  const params = useSearchParams();
  const active = params.get("c");
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? chats.filter((c) => c.title.toLowerCase().includes(s)) : chats;
  }, [chats, q]);
  const pinned = filtered.filter((c) => c.pinned_at).sort(byPinned);
  const recents = filtered.filter((c) => !c.pinned_at).sort(byRecent);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-2 p-3 pb-2">
        <Link href="/chat" onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition hover:bg-muted">
          <span className="grid size-5 place-items-center rounded-full bg-primary text-primary-foreground"><Plus className="size-3.5" /></span>
          New chat
        </Link>
        <label className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-1.5 text-sm">
          <Search className="size-3.5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" aria-label="Search chats"
            className="w-full bg-transparent outline-none placeholder:text-muted-foreground" />
        </label>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-3" aria-label="Chats">
        {pinned.length > 0 && <Section label="Pinned">{pinned.map((c) => <Item key={c.id} chat={c} active={c.id === active} setChats={setChats} onNavigate={onNavigate} />)}</Section>}
        <Section label="Recents">
          {recents.map((c) => <Item key={c.id} chat={c} active={c.id === active} setChats={setChats} onNavigate={onNavigate} />)}
          {!recents.length && (
            <p className="px-2.5 py-2 text-xs text-muted-foreground">{q ? "No chats match." : pinned.length ? "Everything's pinned." : "Your chats will show up here."}</p>
          )}
        </Section>
      </nav>
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-3 first:mt-1">
      <p className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">{label}</p>
      <ul className="space-y-0.5">{children}</ul>
    </div>
  );
}

function Item({ chat, active, setChats, onNavigate }: {
  chat: ChatSummary; active: boolean; setChats: React.Dispatch<React.SetStateAction<ChatSummary[]>>; onNavigate: () => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(chat.title);
  const patch = (p: Partial<ChatSummary>) => setChats((l) => l.map((c) => (c.id === chat.id ? { ...c, ...p } : c)));

  async function togglePin() {
    const want = !chat.pinned_at;
    patch({ pinned_at: want ? new Date().toISOString() : null });
    const r = await setPinned(chat.id, want);
    if ("error" in r && r.error) { patch({ pinned_at: chat.pinned_at }); toast.error(r.error); }
  }
  async function saveTitle() {
    setEditing(false);
    if (!title.trim() || title.trim() === chat.title) { setTitle(chat.title); return; }
    patch({ title: title.trim() });
    const r = await renameChat(chat.id, title);
    if ("error" in r && r.error) { patch({ title: chat.title }); setTitle(chat.title); toast.error(r.error); }
  }
  async function remove() {
    if (!confirm(`Delete "${chat.title}"? This can't be undone.`)) return;
    setChats((l) => l.filter((c) => c.id !== chat.id));
    const r = await deleteChat(chat.id);
    if (r.error) { toast.error(r.error); router.refresh(); return; }
    toast.success("Chat deleted");
    if (active) router.push("/chat");
  }

  if (editing) {
    return (
      <li>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} aria-label="Chat name"
          onBlur={saveTitle}
          onKeyDown={(e) => { if (e.key === "Enter") saveTitle(); if (e.key === "Escape") { setTitle(chat.title); setEditing(false); } }}
          className="w-full rounded-lg border bg-background px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring/40" />
      </li>
    );
  }
  return (
    <li className={cn("group relative flex items-center rounded-lg transition", active ? "bg-muted" : "hover:bg-muted/60")}>
      <Link href={`/chat?c=${chat.id}`} onClick={onNavigate} aria-current={active ? "page" : undefined}
        className={cn("flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-2.5 pr-8 text-sm", active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")}>
        {chat.pinned_at ? <Pin className="size-3.5 shrink-0 opacity-60" /> : <MessageSquare className="size-3.5 shrink-0 opacity-40" />}
        <span className="truncate">{chat.title}</span>
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={`Options for ${chat.title}`}
          className="absolute right-1 grid size-6 place-items-center rounded-md text-muted-foreground opacity-0 transition hover:bg-background hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 data-popup-open:opacity-100 max-md:opacity-100">
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onClick={togglePin}>
            {chat.pinned_at ? <><PinOff /> Unpin</> : <><Pin /> Pin</>}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setEditing(true)}><Pencil /> Rename</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={remove}><Trash2 /> Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

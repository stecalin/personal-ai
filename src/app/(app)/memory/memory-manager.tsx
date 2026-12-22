"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORIES } from "@/lib/ingest/limits";
import { cn } from "@/lib/utils";
import { deleteUpload, forgetChunk, forgetFact, listChunks, listFacts, listUploads, updateFact } from "./actions";
import { PAGE, type ChunkItem, type FactItem, type UploadItem } from "./types";

type Tab = "facts" | "memories" | "uploads";
type Item = FactItem | ChunkItem | UploadItem;
const LOADERS = { facts: listFacts, memories: listChunks, uploads: listUploads } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
const selectCls = "h-8 rounded-md border bg-background px-2 text-sm";

export function MemoryManager({ initialFacts }: { initialFacts: FactItem[] }) {
  const [tab, setTab] = useState<Tab>("facts");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[]>(initialFacts);
  const [more, setMore] = useState(initialFacts.length === PAGE);
  const [loading, start] = useTransition();
  const first = useRef(true);

  // Reload on tab change or (debounced) search.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => start(async () => {
      const rows = await LOADERS[tab](q, 0);
      setItems(rows);
      setMore(rows.length === PAGE);
    }), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [tab, q]);

  const loadMore = () => start(async () => {
    const rows = await LOADERS[tab](q, items.length);
    setItems((i) => [...i, ...rows]);
    setMore(rows.length === PAGE);
  });
  const remove = (id: string) => setItems((list) => list.filter((x) => x.id !== id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-full border p-0.5 text-sm">
          {(["facts", "memories", "uploads"] as Tab[]).map((t) => (
            <button key={t} type="button" onClick={() => { setTab(t); setItems([]); }}
              className={cn("rounded-full px-3 py-1 capitalize transition", tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {t}
            </button>
          ))}
        </div>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${tab}…`} className="max-w-xs" aria-label="Search" />
      </div>

      <ul className={cn("divide-y border-y transition-opacity", loading && "opacity-60")}>
        {items.length === 0 && !loading && (
          <li className="py-10 text-center text-sm text-muted-foreground">
            {q ? "Nothing matches your search." : tab === "facts" ? "No facts yet. Facts are extracted by Claude when it's available." : `No ${tab} yet.`}
          </li>
        )}
        {tab === "facts" && (items as FactItem[]).map((f) => <FactRow key={f.id} f={f} onGone={() => remove(f.id)} />)}
        {tab === "memories" && (items as ChunkItem[]).map((c) => <ChunkRow key={c.id} c={c} onGone={() => remove(c.id)} />)}
        {tab === "uploads" && (items as UploadItem[]).map((u) => <UploadRow key={u.id} u={u} onGone={() => remove(u.id)} />)}
      </ul>
      {more && <Button variant="ghost" onClick={loadMore} disabled={loading} className="w-full">{loading ? "Loading…" : "Load more"}</Button>}
    </div>
  );
}

function useAction() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error?: string }>, ok: string, then?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.error) toast.error(res.error);
      else { toast.success(ok); then?.(); }
    });
  return [pending, run] as const;
}

function FactRow({ f, onGone }: { f: FactItem; onGone: () => void }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState({ subject: f.subject, predicate: f.predicate, object: f.object, category: f.category });
  const [saved, setSaved] = useState(v);
  const [pending, run] = useAction();
  return (
    <li className="py-3">
      {edit ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input value={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} className="h-8 w-full sm:w-32" aria-label="Subject" />
          <Input value={v.predicate} onChange={(e) => setV({ ...v, predicate: e.target.value })} className="h-8 w-full sm:w-36" aria-label="Relation" />
          <Input value={v.object} onChange={(e) => setV({ ...v, object: e.target.value })} className="h-8 min-w-40 flex-1" aria-label="Object" />
          <select aria-label="Category" className={selectCls} value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <Button size="sm" disabled={pending} onClick={() => run(() => updateFact(f.id, v as Parameters<typeof updateFact>[1]), "Fact updated", () => { setSaved(v); setEdit(false); })}>Save</Button>
          <Button size="sm" variant="ghost" onClick={() => { setV(saved); setEdit(false); }}>Cancel</Button>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p><span className="font-medium">{saved.subject === "me" ? "You" : saved.subject}</span> {saved.predicate} <span className="font-medium">{saved.object}</span></p>
            <p className="text-xs text-muted-foreground">{saved.category} · {f.source ?? "unknown source"} · {day(f.created_at)}</p>
          </div>
          <button type="button" onClick={() => setEdit(true)} className="text-xs text-muted-foreground hover:text-foreground">Edit</button>
          <button type="button" disabled={pending} onClick={() => run(() => forgetFact(f.id), "Forgotten", onGone)} className="text-xs text-muted-foreground hover:text-destructive">Forget this</button>
        </div>
      )}
    </li>
  );
}

function ChunkRow({ c, onGone }: { c: ChunkItem; onGone: () => void }) {
  const [open, setOpen] = useState(false);
  const [pending, run] = useAction();
  const m = c.metadata as Record<string, string>;
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <button type="button" onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left">
          <p className={cn("whitespace-pre-line text-sm", !open && "line-clamp-2")}>{c.content}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {m.source ?? m.type} · {m.category ?? "other"} · {day(c.created_at)}
            {c.is_style_sample && " · writing sample"}{!c.for_knowledge && " (style only)"}
          </p>
        </button>
        <button type="button" disabled={pending} onClick={() => run(() => forgetChunk(c.id), "Forgotten", onGone)} className="shrink-0 text-xs text-muted-foreground hover:text-destructive">Forget this</button>
      </div>
    </li>
  );
}

function UploadRow({ u, onGone }: { u: UploadItem; onGone: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, run] = useAction();
  const s = u.stats as { chunks?: number; facts?: number };
  return (
    <li className="flex items-center gap-3 py-3 text-sm">
      <div className="min-w-0 flex-1">
        <p className="truncate">{u.kind === "journal" ? "📝 " : ""}{u.filename}</p>
        <p className="text-xs text-muted-foreground">{u.category} · {u.status} · {s.chunks ?? 0} memories · {s.facts ?? 0} facts · {day(u.created_at)}</p>
      </div>
      {confirm ? (
        <>
          <span className="text-xs text-muted-foreground">Delete it and everything learned from it?</span>
          <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteUpload(u.id), "Deleted", onGone)}>Delete</Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
        </>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} className="text-xs text-muted-foreground hover:text-destructive">Delete</button>
      )}
    </li>
  );
}

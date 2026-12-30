"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { MessageCircle, Search, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { PersonAvatar, PLATFORM_EMOJI } from "@/components/person-avatar";
import { CATEGORIES } from "@/lib/ingest/limits";
import { cn } from "@/lib/utils";
import type { SearchHit } from "@/app/api/search/route";

interface Results {
  mode: "meaning" | "keyword";
  memories: SearchHit[];
  facts: { id: string; subject: string; predicate: string; object: string }[];
  people: { id: string; name: string; relation: string | null; mentions: number }[];
}

const SOURCES = [["document", "📄 Docs"], ["email", "✉️ Email"], ["chat", "💬 Chats"], ["journal", "📝 Journal"]] as const;
const IDEAS = ["my pets", "birthday plans", "trips I took", "what stresses me out", "favorite food", "school"];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const fmtDate = (d: string | null) => {
  if (!d) return null;
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? d.slice(0, 16) : t.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

export function SearchClient({ aiName, initialQuery }: { aiName: string; initialQuery: string }) {
  const [q, setQ] = useState(initialQuery);
  const [query, setQuery] = useState(""); // last submitted
  const [res, setRes] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [sort, setSort] = useState<"best" | "newest">("best");
  const [cache] = useState(() => new Map<string, Results>());
  const started = useRef(false);
  const latest = useRef(0);

  async function run(text: string) {
    const term = text.trim();
    if (!term) return;
    setQuery(term);
    window.history.replaceState(null, "", `/search?q=${encodeURIComponent(term)}`);
    const hit = cache.get(term.toLowerCase());
    const ticket = ++latest.current; // ignore answers to older searches
    if (hit) { setRes(hit); setError(null); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const r = await fetch(`/api/search?q=${encodeURIComponent(term)}`);
      const json = await r.json().catch(() => ({ error: "Search failed" }));
      if (!r.ok) throw new Error(json.error ?? "Search failed");
      cache.set(term.toLowerCase(), json);
      if (ticket === latest.current) setRes(json);
    } catch (e) {
      if (ticket === latest.current) setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  }

  useEffect(() => {
    if (started.current || !initialQuery) return;
    started.current = true;
    run(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shown = useMemo(() => {
    const list = (res?.memories ?? []).filter((m) => (!category || m.category === category) && (!source || m.source_type === source));
    if (sort === "newest") return [...list].sort((a, b) => (new Date(b.date ?? 0).getTime() || 0) - (new Date(a.date ?? 0).getTime() || 0));
    return list;
  }, [res, category, source, sort]);
  const terms = query.split(/\s+/).filter((w) => w.length >= 3);

  return (
    <div className="space-y-5">
      <form onSubmit={(e) => { e.preventDefault(); run(q); }} className="flex items-center gap-2 rounded-2xl border bg-card p-2 pl-4 shadow-sm focus-within:ring-2 focus-within:ring-ring/30">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} aria-label="Search memories"
          placeholder="Try “when did I adopt my cat” or “Sam”" className="min-w-0 flex-1 bg-transparent py-1.5 outline-none placeholder:text-muted-foreground" />
        <button type="submit" disabled={loading || !q.trim()} className="rounded-xl bg-primary px-4 py-1.5 text-sm text-primary-foreground transition disabled:opacity-50">
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {!res && !loading && !error && (
        <div className="flex flex-wrap gap-2">
          {IDEAS.map((i) => (
            <button key={i} type="button" onClick={() => { setQ(i); run(i); }} className="rounded-full border px-3 py-1 text-sm text-muted-foreground transition hover:border-primary/40 hover:text-foreground">{i}</button>
          ))}
        </div>
      )}
      {error && <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">{error}</p>}
      {loading && !res && <div className="columns-1 gap-3 sm:columns-2 lg:columns-3">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="mb-3 h-32 animate-pulse rounded-2xl bg-muted" />)}</div>}

      {res && (
        <div className={cn("space-y-5 transition", loading && "opacity-60")}>
          {res.mode === "keyword" && (
            <p className="text-xs text-muted-foreground">Meaning search is busy right now (free tier limits), so these are exact word matches. Try again in a minute for smarter results.</p>
          )}

          {res.people.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {res.people.map((p) => (
                <Link key={p.id} href={`/people/${p.id}`} className="flex items-center gap-2 rounded-full border bg-card py-1 pl-1 pr-3 text-sm transition hover:border-primary/40">
                  <PersonAvatar name={p.name} className="size-7 text-[10px]" />
                  {p.name}{p.relation && <span className="text-xs text-muted-foreground">· {p.relation}</span>}
                </Link>
              ))}
            </div>
          )}

          {res.facts.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {res.facts.map((f) => <span key={f.id} className="rounded-full bg-primary/8 px-3 py-1 text-sm"><Sparkles className="mr-1 inline size-3 text-primary" />{f.subject} <span className="text-muted-foreground">{f.predicate}</span> {f.object}</span>)}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <Chip on={!category} onClick={() => setCategory(null)}>All topics</Chip>
            {CATEGORIES.map((c) => <Chip key={c} on={category === c} onClick={() => setCategory(category === c ? null : c)}>{c}</Chip>)}
            <span className="mx-1 h-4 w-px bg-border" />
            {SOURCES.map(([s, label]) => <Chip key={s} on={source === s} onClick={() => setSource(source === s ? null : s)}>{label}</Chip>)}
            <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as "best" | "newest")} className="ml-auto h-7 rounded-full border bg-card px-2.5 text-xs">
              <option value="best">Best match</option>
              <option value="newest">Newest</option>
            </select>
          </div>

          {shown.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              Nothing found for “{query}”{category || source ? " with these filters" : ""}. Try other words, or add more memories in the <Link href="/feed" className="text-foreground underline">Feed</Link>.
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">{shown.length} memor{shown.length === 1 ? "y" : "ies"} for “{query}”</p>
              <div className="columns-1 gap-3 sm:columns-2 lg:columns-3">
                {shown.map((m, i) => (
                  <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 15) * 0.025 }} className="mb-3 break-inside-avoid">
                    <ResultCard hit={m} terms={terms} />
                  </motion.div>
                ))}
              </div>
              <Link href={`/chat?q=${encodeURIComponent(`Tell me about ${query}`)}`} className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
                <MessageCircle className="size-4" /> Ask {aiName} about “{query}”
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={cn("rounded-full border px-2.5 py-0.5 text-xs capitalize transition", on ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
      {children}
    </button>
  );
}

function ResultCard({ hit, terms }: { hit: SearchHit; terms: string[] }) {
  const [open, setOpen] = useState(false);
  const icon = hit.platform ? PLATFORM_EMOJI[hit.platform] : hit.source_type === "email" ? "✉️" : hit.source_type === "journal" ? "📝" : hit.source_type === "chat" ? "💬" : "📄";
  const text = open ? hit.content : snippet(hit.content, terms);
  const pct = hit.similarity != null ? Math.round(hit.similarity * 100) : null;
  return (
    <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
      className="block w-full rounded-2xl border bg-card p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>{icon}</span>
        <span className="min-w-0 flex-1 truncate">{hit.source ?? "Memory"}</span>
        {hit.exact && <span className="rounded-full bg-primary/10 px-1.5 text-primary">exact</span>}
        {pct != null && <span title="How closely this matches your search">{pct}%</span>}
      </div>
      {pct != null && <div className="mt-2 h-0.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary/60" style={{ width: `${Math.min(100, pct * 1.4)}%` }} /></div>}
      <p className="mt-2.5 whitespace-pre-line text-sm"><Highlight text={text} terms={terms} /></p>
      <p className="mt-2 flex gap-2 text-xs text-muted-foreground/80">
        {fmtDate(hit.date) && <span>{fmtDate(hit.date)}</span>}
        {hit.category && <span className="capitalize">· {hit.category}</span>}
        <span className="ml-auto">{open ? "Show less" : hit.content.length > 320 ? "Read more" : ""}</span>
      </p>
    </button>
  );
}

function snippet(text: string, terms: string[]) {
  const at = terms.length ? text.search(new RegExp(terms.map(esc).join("|"), "i")) : -1;
  const i = Math.max(0, at - 100);
  const s = text.slice(i, i + 320).trim();
  return `${i > 0 ? "…" : ""}${s}${i + 320 < text.length ? "…" : ""}`;
}

function Highlight({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>;
  const re = new RegExp(`(${terms.map(esc).join("|")})`, "gi");
  return <>{text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-primary/15 px-0.5 text-foreground">{part}</mark> : part))}</>;
}

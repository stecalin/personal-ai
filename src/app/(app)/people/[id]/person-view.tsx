"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { EyeOff, Eye, GitMerge, MessageCircle, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PersonAvatar, PLATFORM_EMOJI } from "@/components/person-avatar";
import { timeAgo } from "@/lib/text-match";
import { deletePerson, listMentions, mergePeople, updatePerson, type Mention } from "../actions";
import { MENTIONS_PAGE, RELATIONS, type Person } from "../types";

type Fact = { id: string; subject: string; predicate: string; object: string; category: string };
const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function PersonView({ person, others, initialMentions, facts, aiName }: {
  person: Person; others: { id: string; name: string }[]; initialMentions: Mention[]; facts: Fact[]; aiName: string;
}) {
  const router = useRouter();
  const [p, setP] = useState(person);
  const [seed, setSeed] = useState(person);
  if (seed !== person) { setSeed(person); setP(person); }
  const [alias, setAlias] = useState("");
  const [mergeInto, setMergeInto] = useState("");
  const [mentions, setMentions] = useState(initialMentions);
  const [more, setMore] = useState(initialMentions.length === MENTIONS_PAGE);
  const [pending, start] = useTransition();

  async function save(patch: Partial<Person>) {
    const prev = p;
    setP({ ...p, ...patch });
    const r = await updatePerson(p.id, patch);
    if (r.error) { setP(prev); toast.error(r.error); return false; }
    return true;
  }
  const addAlias = () => {
    const a = alias.trim();
    if (!a || p.aliases.some((x) => x.toLowerCase() === a.toLowerCase())) return;
    setAlias("");
    save({ aliases: [...p.aliases, a] });
  };
  function merge() {
    const target = others.find((o) => o.id === mergeInto);
    if (!target || !confirm(`Merge ${p.name} into ${target.name}? ${p.name} becomes a nickname of ${target.name}.`)) return;
    start(async () => {
      const r = await mergePeople(p.id, target.id);
      if ("error" in r) { toast.error(r.error); return; }
      toast.success(`Merged into ${target.name}`);
      router.replace(`/people/${target.id}`);
    });
  }
  function remove() {
    if (!confirm(`Remove ${p.name}? They may come back if they show up in a new upload. Hide them instead to keep them out for good.`)) return;
    start(async () => {
      const r = await deletePerson(p.id);
      if (r.error) { toast.error(r.error); return; }
      router.replace("/people");
    });
  }
  function loadMore() {
    start(async () => {
      const next = await listMentions(p.id, mentions.length);
      setMentions((m) => [...m, ...next]);
      setMore(next.length === MENTIONS_PAGE);
    });
  }

  const ago = timeAgo(p.last_seen);
  const terms = [p.name, ...p.aliases, p.name.split(" ")[0]].filter((t) => t.length >= 2);
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <aside className="h-fit space-y-5 rounded-2xl border bg-card p-5 lg:sticky lg:top-4">
        <div className="flex flex-col items-center text-center">
          <PersonAvatar name={p.name} className="size-20 text-2xl" />
          <input defaultValue={p.name} key={p.name} aria-label="Name" maxLength={80}
            onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== p.name) save({ name: v }); else e.target.value = p.name; }}
            className="mt-3 w-full bg-transparent text-center text-xl font-medium outline-none focus:underline" />
          <input defaultValue={p.relation ?? ""} key={`r-${p.relation}`} list="relations" placeholder="How do you know them?" aria-label="Relationship" maxLength={40}
            onBlur={(e) => { const v = e.target.value.trim(); if (v !== (p.relation ?? "")) save({ relation: v || null }); }}
            className="mt-1 w-full bg-transparent text-center text-sm text-primary outline-none placeholder:text-muted-foreground/70" />
          <datalist id="relations">{RELATIONS.map((r) => <option key={r} value={r} />)}</datalist>
        </div>

        <dl className="grid grid-cols-3 gap-2 text-center">
          <div><dt className="text-xs text-muted-foreground">Mentions</dt><dd className="font-medium">{p.mentions.toLocaleString()}</dd></div>
          <div><dt className="text-xs text-muted-foreground">First seen</dt><dd className="text-sm">{fmtDate(p.first_seen)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Last talked</dt><dd className="text-sm">{ago ?? "—"}</dd></div>
        </dl>

        {p.platforms.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {p.platforms.map((x) => <span key={x} className="rounded-full border px-2.5 py-0.5 text-xs">{PLATFORM_EMOJI[x]} {x}</span>)}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="note" className="text-xs text-muted-foreground">Notes</label>
          <textarea id="note" defaultValue={p.note ?? ""} key={`n-${p.id}`} maxLength={1000} rows={3} placeholder={`Birthday, favorite things, how you met… ${aiName} will remember.`}
            onBlur={(e) => { const v = e.target.value.trim(); if (v !== (p.note ?? "")) save({ note: v || null }); }}
            className="w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30" />
        </div>

        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">Also called</p>
          <div className="flex flex-wrap gap-1.5">
            {p.aliases.map((a) => (
              <span key={a} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs">
                {a}
                <button type="button" aria-label={`Remove ${a}`} onClick={() => save({ aliases: p.aliases.filter((x) => x !== a) })}><X className="size-3" /></button>
              </span>
            ))}
            <form onSubmit={(e) => { e.preventDefault(); addAlias(); }}>
              <input value={alias} onChange={(e) => setAlias(e.target.value)} placeholder="+ nickname" maxLength={80} aria-label="Add nickname"
                className="w-24 rounded-full border border-dashed bg-transparent px-2.5 py-0.5 text-xs outline-none" />
            </form>
          </div>
        </div>

        <div className="space-y-2 border-t pt-4">
          <Button className="w-full" nativeButton={false} render={<Link href={`/chat?q=${encodeURIComponent(`What do you know about ${p.name}?`)}`} />}>
            <MessageCircle /> Ask {aiName} about them
          </Button>
          {others.length > 0 && (
            <div className="flex gap-2">
              <select value={mergeInto} onChange={(e) => setMergeInto(e.target.value)} aria-label="Merge into" className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm">
                <option value="">Same person as…</option>
                {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
              <Button size="sm" variant="outline" disabled={!mergeInto || pending} onClick={merge}><GitMerge /> Merge</Button>
            </div>
          )}
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" className="flex-1" onClick={() => save({ hidden: !p.hidden })}>
              {p.hidden ? <><Eye /> Unhide</> : <><EyeOff /> Hide</>}
            </Button>
            <Button size="sm" variant="ghost" className="flex-1 text-destructive" onClick={remove} disabled={pending}><Trash2 /> Remove</Button>
          </div>
        </div>
      </aside>

      <div className="space-y-6">
        {facts.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-medium">What {aiName} knows</h2>
            <ul className="flex flex-wrap gap-2">
              {facts.map((f) => <li key={f.id} className="rounded-full border bg-card px-3 py-1 text-sm">{f.subject} <span className="text-muted-foreground">{f.predicate}</span> {f.object}</li>)}
            </ul>
          </section>
        )}
        <section className="space-y-3">
          <h2 className="text-sm font-medium">Memories with {p.name.split(" ")[0]}</h2>
          {mentions.length === 0 && <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">No memories mention them by name yet.</p>}
          <div className="columns-1 gap-3 md:columns-2">
            {mentions.map((m) => (
              <article key={m.id} className="mb-3 break-inside-avoid rounded-2xl border bg-card p-4 text-sm">
                <p className="whitespace-pre-line text-muted-foreground"><Highlight text={snippet(m.content, terms)} terms={terms} /></p>
                <p className="mt-2 text-xs text-muted-foreground/80">{[m.source, m.date ? fmtDate(m.date) : null].filter(Boolean).join(" · ")}</p>
              </article>
            ))}
          </div>
          {more && <Button variant="outline" size="sm" onClick={loadMore} disabled={pending}>{pending ? "Loading…" : "Show more"}</Button>}
        </section>
      </div>
    </div>
  );
}

/** ~360 chars around the first mention. */
function snippet(text: string, terms: string[]) {
  const re = new RegExp(terms.map(esc).join("|"), "i");
  const i = Math.max(0, (text.search(re) ?? 0) - 120);
  const s = text.slice(i, i + 360).trim();
  return `${i > 0 ? "…" : ""}${s}${i + 360 < text.length ? "…" : ""}`;
}

function Highlight({ text, terms }: { text: string; terms: string[] }) {
  const re = new RegExp(`(${terms.map(esc).join("|")})`, "gi");
  return <>{text.split(re).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-primary/15 px-0.5 text-foreground">{part}</mark> : part))}</>;
}

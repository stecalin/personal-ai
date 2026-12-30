"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PersonAvatar, PLATFORM_EMOJI } from "@/components/person-avatar";
import { timeAgo } from "@/lib/text-match";
import { cn } from "@/lib/utils";
import { addPerson } from "./actions";
import { RELATIONS, type Person } from "./types";

type Sort = "mentions" | "recent" | "az";

export function PeopleGrid({ initial }: { initial: Person[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("mentions");
  const [rel, setRel] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRel, setNewRel] = useState("");

  const hiddenCount = initial.filter((p) => p.hidden).length;
  const relations = [...new Set(initial.map((p) => p.relation).filter(Boolean))] as string[];
  const people = useMemo(() => {
    const s = q.trim().toLowerCase();
    return initial
      .filter((p) => p.hidden === showHidden)
      .filter((p) => !rel || p.relation === rel)
      .filter((p) => !s || p.name.toLowerCase().includes(s) || p.aliases.some((a) => a.toLowerCase().includes(s)) || p.relation?.toLowerCase().includes(s))
      .sort((a, b) => sort === "az" ? a.name.localeCompare(b.name) : sort === "recent" ? (b.last_seen ?? "").localeCompare(a.last_seen ?? "") : b.mentions - a.mentions);
  }, [initial, q, sort, rel, showHidden]);

  async function add() {
    const r = await addPerson({ name: newName, relation: newRel || null });
    if ("error" in r) { toast.error(r.error); return; }
    setAdding(false); setNewName(""); setNewRel("");
    router.push(`/people/${r.id}`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-48 flex-1 items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm">
          <Search className="size-3.5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" aria-label="Search people" className="w-full bg-transparent outline-none placeholder:text-muted-foreground" />
        </label>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-8 rounded-full border bg-card px-3 text-sm">
          <option value="mentions">Most mentioned</option>
          <option value="recent">Recently talked</option>
          <option value="az">A–Z</option>
        </select>
        <Button size="sm" variant="outline" className="rounded-full" onClick={() => setAdding((a) => !a)}><Plus /> Add person</Button>
      </div>

      {relations.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {[null, ...relations].map((r) => (
            <button key={r ?? "all"} type="button" onClick={() => setRel(r)}
              className={cn("rounded-full border px-3 py-1 text-xs transition", rel === r ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {r ?? "Everyone"}
            </button>
          ))}
        </div>
      )}

      {adding && (
        <form className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Name" maxLength={80} className="w-48 flex-1" />
          <Input value={newRel} onChange={(e) => setNewRel(e.target.value)} placeholder="How you know them" maxLength={40} list="relations" className="w-48 flex-1" />
          <datalist id="relations">{RELATIONS.map((r) => <option key={r} value={r} />)}</datalist>
          <Button type="submit" size="sm" disabled={!newName.trim()}>Add</Button>
        </form>
      )}

      {people.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {initial.length === 0
            ? <>No one yet. Import a chat or email export in the <Link href="/feed" className="text-foreground underline">Feed</Link>, or write a journal entry that mentions someone.</>
            : "No one matches."}
        </div>
      ) : (
        <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
          {people.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 20) * 0.02 }} className="mb-3 break-inside-avoid">
              <PersonCard p={p} />
            </motion.div>
          ))}
        </div>
      )}

      {hiddenCount > 0 && (
        <button type="button" onClick={() => setShowHidden((s) => !s)} className="text-xs text-muted-foreground hover:text-foreground">
          {showHidden ? "← Back to everyone" : `Show hidden (${hiddenCount})`}
        </button>
      )}
    </div>
  );
}

function PersonCard({ p }: { p: Person }) {
  const ago = timeAgo(p.last_seen);
  return (
    <Link href={`/people/${p.id}`} className="group block rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center gap-3">
        <PersonAvatar name={p.name} />
        <div className="min-w-0">
          <p className="truncate font-medium">{p.name}</p>
          <p className={cn("truncate text-xs", p.relation ? "text-primary" : "text-muted-foreground/70")}>{p.relation ?? "How do you know them?"}</p>
        </div>
      </div>
      {p.note && <p className="mt-3 line-clamp-4 text-sm text-muted-foreground">{p.note}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span>{p.mentions.toLocaleString()} mention{p.mentions === 1 ? "" : "s"}</span>
        {ago && <span>· last {ago}</span>}
        {p.platforms.length > 0 && <span className="ml-auto tracking-widest" title={p.platforms.join(", ")}>{p.platforms.map((x) => PLATFORM_EMOJI[x] ?? "").join("")}</span>}
      </div>
    </Link>
  );
}

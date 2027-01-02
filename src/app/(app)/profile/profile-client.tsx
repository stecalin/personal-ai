"use client";
import { AvatarGlyph } from "@/components/ai/ai-avatar";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AchievementsGrid } from "@/components/achievements-grid";
import { Button } from "@/components/ui/button";
import { ACHIEVEMENTS, type AllStats } from "@/lib/achievements";
import type { AI } from "@/lib/auth";
import { BASES } from "@/lib/bases";
import { unlocksAt } from "@/lib/avatars";
import { LEVELS, levelForXp, type GrowthStats } from "@/lib/growth";
import { CATEGORIES } from "@/lib/ingest/limits";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { LevelUp } from "../dashboard/level-up";

export interface Post { id: string; kind: "document" | "email" | "chat" | "journal"; category: string; created_at: string; title: string; body: string; source: string }
interface Fact { id: string; subject: string; predicate: string; object: string; category: string; created_at: string }
interface Milestone { id: string; type: string; title: string; created_at: string; xp_delta: number }
type Tab = "memories" | "facts" | "badges" | "milestones";

const CAT_EMOJI: Record<string, string> = { family: "🏡", work: "💼", school: "🎓", hobbies: "🎨", health: "🌿", goals: "🎯", other: "✨" };
const KIND_EMOJI: Record<string, string> = { email: "✉️", chat: "💬", journal: "📝", document: "📄" };
const fmt = (n: number) => (n >= 10_000 ? `${(n / 1000).toFixed(1)}k` : n.toLocaleString());
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Avatar inside an XP ring (like a story ring), circumference animates as XP grows. */
function LevelRing({ avatar, progress, onClick }: { avatar: string; progress: number; onClick: () => void }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <button type="button" onClick={onClick} aria-label="See level journey" className="relative size-28 shrink-0 transition active:scale-95 sm:size-36">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="4" className="stroke-muted" />
        <motion.circle cx="60" cy="60" r={r} fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-primary"
          strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - Math.max(0.02, progress)) }} transition={{ duration: 1, ease: "easeOut" }} />
      </svg>
      <span className="absolute inset-3 flex items-center justify-center rounded-full bg-card text-5xl shadow-sm sm:text-6xl"><AvatarGlyph avatar={avatar} /></span>
    </button>
  );
}

function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 flex items-end justify-center bg-foreground/20 backdrop-blur-sm sm:items-center" onClick={onClose}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div role="dialog" aria-modal className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-card p-6 shadow-xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 28 }}>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ProfileClient({ userId, ai: initialAi, stats, allStats, badges, fresh, posts, facts, milestones, bio }: {
  userId: string; ai: AI; stats: GrowthStats; allStats: AllStats | null; badges: { key: string; unlocked_at: string }[]; fresh: string[];
  posts: Post[]; facts: Fact[]; milestones: Milestone[]; bio: string | null;
}) {
  const [supabase] = useState(createClient);
  const [ai, setAi] = useState(initialAi);
  const [tab, setTab] = useState<Tab>("memories");
  const [cat, setCat] = useState<string | null>(null);
  const [open, setOpen] = useState<Post | null>(null);
  const [journey, setJourney] = useState(false);
  const [levelUp, setLevelUp] = useState(false);
  const [liked, setLiked] = useState<Set<string>>(() => new Set());
  const [burst, setBurst] = useState<string | null>(null);

  // Celebrate badges unlocked since the last visit.
  useEffect(() => {
    if (!fresh.length) return;
    for (const k of fresh) {
      const a = ACHIEVEMENTS.find((x) => x.key === k);
      if (a) toast.success(`${a.emoji} Badge unlocked: ${a.title}`, { description: a.desc });
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTab("badges");
  }, [fresh]);

  // Likes are just for fun: kept on this device only.
  useEffect(() => {
    const saved = localStorage.getItem(`myai-likes-${ai.id}`);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setLiked(new Set(JSON.parse(saved)));
  }, [ai.id]);
  const toggleLike = (id: string, force?: boolean) => setLiked((s) => {
    const n = new Set(s);
    if (force ?? !n.has(id)) n.add(id); else n.delete(id);
    localStorage.setItem(`myai-likes-${ai.id}`, JSON.stringify([...n]));
    return n;
  });

  // Live XP / level-ups.
  useEffect(() => {
    const ch = supabase.channel("profile").on("postgres_changes", { event: "UPDATE", schema: "public", table: "ais", filter: `user_id=eq.${userId}` }, (p) => {
      const next = p.new as AI;
      setAi((a) => { if (next.level > a.level) setLevelUp(true); return { ...a, xp: next.xp, level: next.level }; });
    }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [supabase, userId]);

  const lvl = levelForXp(ai.xp);
  const handle = `@${ai.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of posts) m[p.category] = (m[p.category] ?? 0) + 1;
    return m;
  }, [posts]);
  const shown = cat ? posts.filter((p) => p.category === cat) : posts;
  const shownFacts = cat ? facts.filter((f) => f.category === cat) : facts;

  return (
    <div className="mx-auto max-w-4xl space-y-8 pt-6">
      <LevelUp show={levelUp} level={lvl.level} name={lvl.name} avatar={ai.avatar} onDone={() => setLevelUp(false)} />

      {/* Header */}
      <header className="flex items-center gap-6 sm:gap-12">
        <LevelRing avatar={ai.avatar} progress={lvl.progress} onClick={() => setJourney(true)} />
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="truncate text-xl font-medium">{handle}</h1>
            <div className="flex gap-2">
              <Button size="sm" nativeButton={false} render={<Link href="/chat" />}>Message</Button>
              <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/feed" />}>Feed</Button>
              <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(`${ai.name} · Level ${lvl.level} ${lvl.name} on MyAI`); toast.success("Copied"); }}>Share</Button>
            </div>
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm sm:gap-8">
            <li><span className="font-medium tabular-nums">{fmt(stats.memories)}</span> <span className="text-muted-foreground">memories</span></li>
            <li><span className="font-medium tabular-nums">{fmt(stats.facts)}</span> <span className="text-muted-foreground">facts</span></li>
            <li><span className="font-medium tabular-nums">{fmt(stats.words)}</span> <span className="text-muted-foreground">words</span></li>
            <li><button type="button" onClick={() => setTab("badges")} className="hover:underline"><span className="font-medium tabular-nums">{badges.length}</span> <span className="text-muted-foreground">badges</span></button></li>
          </ul>
          <div className="space-y-0.5 text-sm">
            <p className="font-medium">{ai.name}</p>
            <p className="text-muted-foreground">{BASES[ai.base].emoji} {BASES[ai.base].name} · Lv {lvl.level} {lvl.name}</p>
            {bio && <p>{bio}</p>}
            <button type="button" onClick={() => setJourney(true)} className="text-xs text-muted-foreground hover:text-foreground">
              {lvl.next ? `${(lvl.next.xp - ai.xp).toLocaleString()} XP to ${lvl.next.name} →` : "Max level reached ✦"}
            </button>
          </div>
        </div>
      </header>

      {/* Highlights */}
      <div className="flex gap-5 overflow-x-auto pb-1">
        {CATEGORIES.map((c) => (
          <button key={c} type="button" onClick={() => setCat(cat === c ? null : c)} className="flex shrink-0 flex-col items-center gap-1.5">
            <span className={cn("flex size-16 items-center justify-center rounded-full border bg-card text-2xl transition",
              cat === c ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : counts[c] ? "" : "opacity-40")}>
              {CAT_EMOJI[c]}
            </span>
            <span className="text-xs capitalize text-muted-foreground">{c}{counts[c] ? ` · ${counts[c]}` : ""}</span>
          </button>
        ))}
      </div>

      {/* Tabs */}
      <nav className="flex justify-center gap-6 border-t sm:gap-10 text-xs uppercase tracking-widest">
        {(["memories", "facts", "badges", "milestones"] as Tab[]).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)}
            className={cn("-mt-px border-t py-3 transition", tab === t ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {t}
          </button>
        ))}
      </nav>

      {/* Pinterest-style masonry */}
      {tab === "memories" && (shown.length === 0 ? (
        <Empty text={cat ? `No ${cat} memories yet.` : "No memories yet."} />
      ) : (
        <div className="columns-2 gap-3 sm:columns-3">
          {shown.map((p, i) => (
            <motion.article key={p.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}
              onClick={() => setOpen(p)} onDoubleClick={(e) => { e.stopPropagation(); toggleLike(p.id, true); setBurst(p.id); setTimeout(() => setBurst(null), 700); }}
              className="group relative mb-3 cursor-pointer break-inside-avoid overflow-hidden rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <span>{KIND_EMOJI[p.kind] ?? "📄"}</span>
                <span className="truncate">{p.title || p.source}</span>
              </div>
              <p className={cn("whitespace-pre-line", p.kind === "journal" ? "text-lg leading-snug" : "text-sm leading-relaxed",
                i % 3 === 0 ? "line-clamp-[10]" : i % 3 === 1 ? "line-clamp-5" : "line-clamp-7")}>
                {p.body.replace(/^Email from[^\n]*\nSubject:[^\n]*(\nDate:[^\n]*)?\n\n/, "")}
              </p>
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>{day(p.created_at)}</span>
                <button type="button" aria-label={liked.has(p.id) ? "Unlike" : "Like"} onClick={(e) => { e.stopPropagation(); toggleLike(p.id); }}
                  className={cn("transition", liked.has(p.id) ? "scale-110" : "opacity-0 group-hover:opacity-100")}>
                  {liked.has(p.id) ? "❤️" : "🤍"}
                </button>
              </div>
              <AnimatePresence>
                {burst === p.id && (
                  <motion.span className="pointer-events-none absolute inset-0 flex items-center justify-center text-6xl"
                    initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1.2, opacity: 1 }} exit={{ scale: 1.5, opacity: 0 }}>❤️</motion.span>
                )}
              </AnimatePresence>
            </motion.article>
          ))}
        </div>
      ))}

      {tab === "facts" && (shownFacts.length === 0 ? (
        <Empty text="Facts appear once Claude can read your uploads." />
      ) : (
        <div className="columns-2 gap-3 sm:columns-3">
          {shownFacts.map((f) => (
            <div key={f.id} className="mb-3 break-inside-avoid rounded-2xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">{CAT_EMOJI[f.category] ?? "✨"} {f.category}</p>
              <p className="mt-1.5"><span className="font-medium">{f.subject === "me" ? "You" : f.subject}</span> {f.predicate} <span className="font-medium">{f.object}</span></p>
            </div>
          ))}
        </div>
      ))}

      {tab === "badges" && <AchievementsGrid stats={allStats} badges={badges} fresh={fresh} />}

      {tab === "milestones" && (milestones.length === 0 ? <Empty text="No milestones yet." /> : (
        <ol className="mx-auto max-w-md space-y-4 border-l pl-6">
          {milestones.map((m) => (
            <li key={m.id} className="relative">
              <span className="absolute -left-[31px] top-1 size-2.5 rounded-full bg-primary" />
              <p className="text-sm">{m.title}</p>
              <p className="text-xs text-muted-foreground">{day(m.created_at)}</p>
            </li>
          ))}
        </ol>
      ))}

      {/* Post detail */}
      <Modal open={!!open} onClose={() => setOpen(null)}>
        {open && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm">
              <AvatarGlyph avatar={ai.avatar} className="text-2xl" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{handle}</p>
                <p className="truncate text-xs text-muted-foreground">{KIND_EMOJI[open.kind]} {open.source} · {day(open.created_at)} · {open.category}</p>
              </div>
              <button type="button" aria-label="Like" onClick={() => toggleLike(open.id)} className="text-xl">{liked.has(open.id) ? "❤️" : "🤍"}</button>
            </div>
            <p className="whitespace-pre-line leading-relaxed">{open.body}</p>
            <Button variant="outline" className="w-full" nativeButton={false} render={<Link href={`/chat`} />}>Ask {ai.name} about this</Button>
          </div>
        )}
      </Modal>

      {/* Level journey */}
      <Modal open={journey} onClose={() => setJourney(false)}>
        <div className="space-y-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Level journey</p>
            <p className="text-xl font-medium">{ai.xp.toLocaleString()} XP</p>
          </div>
          <ol className="space-y-2">
            {LEVELS.map((l) => {
              const done = ai.xp >= l.xp, current = l.level === lvl.level;
              return (
                <li key={l.level} className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm", current && "bg-primary/10")}>
                  <span className={cn("flex size-7 items-center justify-center rounded-full text-xs", done ? "bg-primary text-primary-foreground" : "border text-muted-foreground")}>{l.level}</span>
                  <span className={cn("flex-1", !done && "text-muted-foreground")}>
                    {l.name}
                    {unlocksAt(l.level).length > 0 && l.level > 1 && (
                      <span className="mt-0.5 flex flex-wrap items-center gap-1">
                        {unlocksAt(l.level).map((u) => (
                          <span key={u.id} className={cn("inline-flex items-center gap-1 rounded-full border px-1.5 text-[10px]", !done && "opacity-60")}>
                            {u.kind === "cat" ? <AvatarGlyph avatar={u.id} className="text-xs" /> : "🎨"} {u.label}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">{done ? (current ? "you are here" : "✓") : `${l.xp.toLocaleString()} XP`}</span>
                </li>
              );
            })}
          </ol>
          <p className="text-xs text-muted-foreground">Earn XP by uploading (+10), every 100 words read (+1), facts learned (+3), journal entries (+5), feedback (+2) and badges (+15 to +100).</p>
        </div>
      </Modal>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="space-y-3 py-16 text-center">
      <p className="text-muted-foreground">{text}</p>
      <Link href="/feed" className="text-sm underline underline-offset-4">Feed your AI</Link>
    </div>
  );
}

"use client";
import { motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AIAvatar } from "@/components/ai/ai-avatar";
import { StyleCard } from "@/components/ai/style-card";
import type { AI } from "@/lib/auth";
import { BASES } from "@/lib/bases";
import { levelForXp, styleMatchScore, type GrowthStats } from "@/lib/growth";
import type { StyleProfile } from "@/lib/style/refresh";
import { createClient } from "@/lib/supabase/client";
import { Coverage } from "./coverage";
import { KnowledgeGraph } from "./knowledge-graph";
import { LevelUp } from "./level-up";
import { Timeline } from "./timeline";
import type { EventRow, FactRow, UploadLite } from "./types";

const fmt = (n: number) => (n >= 10_000 ? `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}k` : n.toLocaleString());

export function DashboardClient(props: {
  userId: string; ai: AI; dark: boolean; initialStats: GrowthStats; initialFacts: FactRow[]; initialUploads: UploadLite[];
  initialEvents: EventRow[]; initialStyle: { profile: StyleProfile | null; count: number };
}) {
  const { userId, dark } = props;
  const [supabase] = useState(createClient);
  const [ai, setAi] = useState(props.ai);
  const [stats, setStats] = useState(props.initialStats);
  const [facts, setFacts] = useState(props.initialFacts);
  const [uploads, setUploads] = useState(props.initialUploads);
  const [events, setEvents] = useState(props.initialEvents);
  const [style, setStyle] = useState(props.initialStyle);
  const [levelUp, setLevelUp] = useState(false);
  const levelRef = useRef(props.ai.level);
  const refetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refetchStats = useCallback(() => {
    if (refetchTimer.current) clearTimeout(refetchTimer.current);
    refetchTimer.current = setTimeout(async () => {
      const res = await fetch("/api/stats", { cache: "no-store" });
      if (res.ok) setStats(await res.json());
    }, 800);
  }, []);

  useEffect(() => {
    const own = `user_id=eq.${userId}`;
    const ch = supabase
      .channel("growth")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "ais", filter: own }, (p) => {
        const next = p.new as AI;
        if (next.level > levelRef.current) setLevelUp(true);
        levelRef.current = next.level;
        setAi((a) => ({ ...a, xp: next.xp, level: next.level }));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "growth_events", filter: own }, (p) => {
        setEvents((e) => [p.new as EventRow, ...e].slice(0, 30));
        refetchStats();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "facts", filter: own }, (p) => {
        setFacts((f) => [p.new as FactRow, ...f].slice(0, 300));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "uploads", filter: own }, (p) => {
        if (p.eventType === "DELETE") return setUploads((u) => u.filter((x) => x.id !== (p.old as UploadLite).id));
        const row = p.new as UploadLite;
        setUploads((u) => (u.some((x) => x.id === row.id) ? u.map((x) => (x.id === row.id ? row : x)) : [row, ...u]));
        if (row.status === "done") refetchStats();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "style_profiles", filter: own }, (p) => {
        const row = p.new as { profile_json: StyleProfile; sample_count: number };
        if (row?.profile_json) setStyle({ profile: row.profile_json, count: row.sample_count });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [supabase, userId, refetchStats]);

  const lvl = levelForXp(ai.xp);
  const score = styleMatchScore(stats);
  const tiles = [
    ["Memories", stats.memories], ["Facts learned", stats.facts], ["Emails", stats.emails],
    ["Words read", stats.words], ["Writing samples", stats.style_samples], ["Conversations", stats.conversations],
  ] as const;

  return (
    <div className="space-y-14 pt-8">
      <LevelUp show={levelUp} level={lvl.level} name={lvl.name} avatar={ai.avatar} onDone={() => setLevelUp(false)} />

      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-5">
          <AIAvatar avatar={ai.avatar} className="size-16 text-4xl" />
          <div className="space-y-1">
            <h1 className="text-3xl font-medium tracking-tight">{ai.name}</h1>
            <p className="text-sm text-muted-foreground">Level {lvl.level} · {lvl.name} · {BASES[ai.base].name}</p>
          </div>
        </div>
        <div className="w-full space-y-1.5 sm:w-64">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <motion.div className="h-full rounded-full bg-primary" initial={false} animate={{ width: `${Math.round(lvl.progress * 100)}%` }} transition={{ duration: 0.8 }} />
          </div>
          <p className="text-xs text-muted-foreground">{ai.xp.toLocaleString()} XP{lvl.next ? ` · ${(lvl.next.xp - ai.xp).toLocaleString()} to ${lvl.next.name}` : " · max level"}</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map(([label, n]) => (
          <div key={label} className="space-y-1">
            <motion.p key={n} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} className="text-2xl font-medium tabular-nums">{fmt(n)}</motion.p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-medium">What {ai.name} knows</h2>
          {stats.memories === 0 && <Link href="/feed" className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">Feed it something</Link>}
        </div>
        <KnowledgeGraph facts={facts} uploads={uploads} aiName={ai.name} dark={dark} />
      </section>

      <div className="grid gap-14 lg:grid-cols-[1fr_300px]">
        <section className="space-y-4">
          <h2 className="text-sm font-medium">Timeline</h2>
          <Timeline events={events} />
        </section>
        <div className="space-y-12">
          <section className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-medium">Style match</h2>
              <span className="text-xs text-muted-foreground">estimate</span>
            </div>
            <p className="text-3xl font-medium tabular-nums">{score}<span className="text-base text-muted-foreground">/100</span></p>
            <p className="text-xs text-muted-foreground">Based on how many writing samples you&apos;ve shared, how varied they are, and your 👍 rate.</p>
          </section>
          <StyleCard profile={style.profile} sampleCount={style.count} />
          <Coverage coverage={stats.coverage ?? {}} />
        </div>
      </div>
    </div>
  );
}

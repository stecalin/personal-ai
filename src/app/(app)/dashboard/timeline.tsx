"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import type { EventRow } from "./types";

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
function ago(iso: string, now: number) {
  const s = Math.round((new Date(iso).getTime() - now) / 1000);
  if (s > -45) return "just now";
  const m = Math.round(s / 60);
  if (m > -60) return rtf.format(m, "minute");
  const h = Math.round(m / 60);
  if (h > -24) return rtf.format(h, "hour");
  return rtf.format(Math.round(h / 24), "day");
}

const ICON: Record<string, string> = { learned_fact: "✦", upload_done: "◦", level_up: "▲", style_updated: "✎", born: "✧", achievement: "★" };

export function Timeline({ events }: { events: EventRow[] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  if (!events.length) return <p className="text-sm text-muted-foreground">Nothing learned yet.</p>;
  return (
    <ol className="space-y-3">
      <AnimatePresence initial={false}>
        {events.map((e) => (
          <motion.li key={e.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 text-sm">
            <span className="w-3 shrink-0 text-muted-foreground" aria-hidden>{ICON[e.type] ?? "·"}</span>
            <span className="min-w-0 flex-1">{e.title}{e.xp_delta > 0 && <span className="ml-1.5 text-xs text-muted-foreground">+{e.xp_delta} XP</span>}</span>
            <time dateTime={e.created_at} className="shrink-0 text-xs text-muted-foreground">{ago(e.created_at, now)}</time>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}

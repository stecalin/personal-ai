"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { ACHIEVEMENTS, TIER_XP, progressOf, type Achievement, type AllStats, type Tier } from "@/lib/achievements";
import { cn } from "@/lib/utils";

const TIER_RING: Record<Tier, string> = {
  bronze: "ring-[#d9a679]/60 bg-[#f6e6d6]",
  silver: "ring-[#b8bcc6]/70 bg-[#eceef2]",
  gold: "ring-[#e2b93b]/70 bg-[#fbefc4]",
};

export function AchievementsGrid({ stats, badges, fresh = [] }: {
  stats: AllStats | null; badges: { key: string; unlocked_at: string }[]; fresh?: string[];
}) {
  const [open, setOpen] = useState<Achievement | null>(null);
  const when = new Map(badges.map((b) => [b.key, b.unlocked_at]));
  const list = [...ACHIEVEMENTS].sort((x, y) => Number(when.has(y.key)) - Number(when.has(x.key)));

  return (
    <div className="space-y-4">
      <p className="text-center text-sm text-muted-foreground">
        <span className="font-medium text-foreground tabular-nums">{when.size}</span> of {ACHIEVEMENTS.length} badges
      </p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {list.map((a, i) => {
          const got = when.has(a.key);
          const pct = stats ? progressOf(a, stats) : 0;
          return (
            <motion.button key={a.key} type="button" onClick={() => setOpen(open?.key === a.key ? null : a)}
              initial={fresh.includes(a.key) ? { scale: 0.6, opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={fresh.includes(a.key) ? { type: "spring", stiffness: 260, damping: 14, delay: 0.2 } : { delay: Math.min(i, 18) * 0.02 }}
              className={cn("flex flex-col items-center gap-1.5 rounded-2xl border bg-card p-3 text-center transition hover:-translate-y-0.5",
                open?.key === a.key && "ring-2 ring-primary")}>
              <span className={cn("flex size-14 items-center justify-center rounded-full text-2xl ring-2",
                got ? TIER_RING[a.tier] : "bg-muted ring-transparent grayscale opacity-40")}>
                {a.emoji}
              </span>
              <span className={cn("line-clamp-1 text-xs font-medium", !got && "text-muted-foreground")}>{a.title}</span>
              {!got && (
                <span className="h-1 w-full overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-primary/60" style={{ width: `${Math.round(pct * 100)}%` }} />
                </span>
              )}
            </motion.button>
          );
        })}
      </div>
      {open && (
        <div className="rounded-2xl border bg-card p-4 text-sm">
          <p className="font-medium">{open.emoji} {open.title} <span className="ml-1 text-xs capitalize text-muted-foreground">{open.tier} · +{TIER_XP[open.tier]} XP</span></p>
          <p className="mt-1 text-muted-foreground">{open.desc}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {when.has(open.key)
              ? `Unlocked ${new Date(when.get(open.key)!).toLocaleDateString()}`
              : stats ? `${Math.min(open.value(stats), open.goal).toLocaleString()} / ${open.goal.toLocaleString()}` : "Keep going"}
          </p>
        </div>
      )}
    </div>
  );
}

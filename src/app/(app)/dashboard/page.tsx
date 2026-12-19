import Link from "next/link";
import { AIAvatar } from "@/components/ai/ai-avatar";
import { requireAI } from "@/lib/auth";
import { BASES } from "@/lib/bases";
import { levelForXp } from "@/lib/growth";

export default async function DashboardPage() {
  const { ai } = await requireAI();
  const base = BASES[ai.base];
  const lvl = levelForXp(ai.xp);
  return (
    <div className="max-w-2xl space-y-10 pt-10">
      <div className="space-y-5">
        <AIAvatar avatar={ai.avatar} className="size-16 text-4xl" />
        <div className="space-y-1">
          <h1 className="text-3xl font-medium tracking-tight">{ai.name}</h1>
          <p className="text-muted-foreground">Level {lvl.level} · {lvl.name} · {base.name}</p>
        </div>
        <div className="space-y-1.5">
          <div className="h-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(lvl.progress * 100)}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">{ai.xp} XP{lvl.next ? ` · ${lvl.next.xp - ai.xp} to ${lvl.next.name}` : ""}</p>
        </div>
      </div>
      <p className="text-muted-foreground">
        <Link href="/feed" className="text-foreground underline underline-offset-4">Feed it</Link> your writing and memories to help it grow.
      </p>
    </div>
  );
}

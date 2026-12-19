import { AIAvatar } from "@/components/ai/ai-avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAI } from "@/lib/auth";
import { BASES } from "@/lib/bases";

export default async function DashboardPage() {
  const { ai } = await requireAI();
  const base = BASES[ai.base];
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <AIAvatar avatar={ai.avatar} color={ai.color} className="size-16 text-4xl" />
        <div>
          <h1 className="text-2xl font-bold">{ai.name}</h1>
          <p className="text-muted-foreground">Level {ai.level} · {ai.xp} XP · {base.emoji} {base.name}</p>
        </div>
      </div>
      <Card>
        <CardHeader><CardTitle>Your AI is a newborn</CardTitle></CardHeader>
        <CardContent className="text-muted-foreground">Feed it your writing and memories to watch it grow. The live growth dashboard arrives in Phase 6.</CardContent>
      </Card>
    </div>
  );
}

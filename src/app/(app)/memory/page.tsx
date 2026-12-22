export const metadata = { title: "Memory" };
import { requireAI } from "@/lib/auth";
import { listFacts } from "./actions";
import { MemoryManager } from "./memory-manager";

export default async function MemoryPage() {
  const { ai } = await requireAI();
  const facts = await listFacts();
  return (
    <div className="space-y-8 pt-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-medium tracking-tight">Memory</h1>
        <p className="text-muted-foreground">Everything {ai.name} knows about you. Edit it, or make it forget.</p>
      </div>
      <MemoryManager initialFacts={facts} />
    </div>
  );
}
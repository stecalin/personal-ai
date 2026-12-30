export const metadata = { title: "Search" };
import { requireAI } from "@/lib/auth";
import { SearchClient } from "./search-client";

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { ai } = await requireAI();
  const { q } = await searchParams;
  return (
    <div className="space-y-6 pt-4">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Search memories</h1>
        <p className="mt-1 text-sm text-muted-foreground">Search everything {ai.name} has read by meaning, not just exact words.</p>
      </div>
      <SearchClient aiName={ai.name} initialQuery={typeof q === "string" ? q.slice(0, 300) : ""} />
    </div>
  );
}

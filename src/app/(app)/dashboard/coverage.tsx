"use client";
import { useState } from "react";
import { CATEGORIES } from "@/lib/ingest/limits";

/** Single-series horizontal bars (one accent hue, no legend), hover/focus tooltip, plus a table view. */
export function Coverage({ coverage }: { coverage: Record<string, number> }) {
  const [hover, setHover] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  const rows = CATEGORIES.map((c) => ({ c, n: coverage[c] ?? 0 }));
  const max = Math.max(1, ...rows.map((r) => r.n));
  const total = rows.reduce((a, r) => a + r.n, 0);
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-medium">Knowledge by category</h2>
        <button type="button" onClick={() => setTable((t) => !t)} className="text-xs text-muted-foreground hover:text-foreground">{table ? "Chart" : "Table"}</button>
      </div>
      {table ? (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th className="font-normal">Category</th><th className="text-right font-normal">Items</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.c}><td className="capitalize">{r.c}</td><td className="text-right tabular-nums">{r.n}</td></tr>)}</tbody>
        </table>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.c} className="group relative grid grid-cols-[64px_1fr_32px] items-center gap-2 text-xs"
              onMouseEnter={() => setHover(r.c)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(r.c)} onBlur={() => setHover(null)} tabIndex={0}
              aria-label={`${r.c}: ${r.n} items`}>
              <span className="capitalize text-muted-foreground">{r.c}</span>
              <span className="h-2 rounded-full bg-muted">
                <span className="block h-full rounded-full bg-primary transition-all duration-700" style={{ width: `${r.n ? Math.max(4, (r.n / max) * 100) : 0}%` }} />
              </span>
              <span className="text-right tabular-nums text-muted-foreground">{r.n || ""}</span>
              {hover === r.c && (
                <span role="tooltip" className="pointer-events-none absolute -top-7 left-16 z-10 rounded-md border bg-popover px-2 py-1 text-foreground shadow-sm">
                  <span className="capitalize">{r.c}</span>: {r.n} item{r.n === 1 ? "" : "s"} · {total ? Math.round((r.n / total) * 100) : 0}%
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FactRow, UploadLite } from "./types";

const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), { ssr: false });

// Validated categorical slots (dataviz reference palette; passes CVD + contrast on cream and night).
const PALETTE = {
  light: { person: "#257de0", place: "#f47230", topic: "#00b894", category: "#f2a600" },
  dark: { person: "#338ced", place: "#e76624", topic: "#00a888", category: "#d28e05" },
};
type Kind = "self" | "person" | "place" | "topic" | "category" | "source";
const LEGEND: { kind: Exclude<Kind, "self" | "source">; label: string }[] = [
  { kind: "person", label: "People" }, { kind: "place", label: "Places" }, { kind: "topic", label: "Topics & events" }, { kind: "category", label: "Categories" },
];

interface GNode { id: string; label: string; kind: Kind; x?: number; y?: number }
interface GLink { source: string; target: string; label: string }

const kindOf = (t: string): Kind => (t === "self" ? "self" : t === "person" ? "person" : t === "place" ? "place" : "topic");

export function KnowledgeGraph({ facts, uploads, aiName, dark }: { facts: FactRow[]; uploads: UploadLite[]; aiName: string; dark: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [nodeCache] = useState(() => new Map<string, GNode>()); // keeps positions stable as nodes are added
  const colors = dark ? PALETTE.dark : PALETTE.light;
  const ink = dark ? "#efe9df" : "#2b2825";
  const muted = dark ? "#9c958a" : "#8a8379";

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const data = useMemo(() => {
    const nodes = new Map<string, GNode>();
    const links: GLink[] = [];
    const node = (id: string, label: string, kind: Kind) => {
      if (!nodes.has(id)) {
        const cached = nodeCache.get(id) ?? { id, label, kind };
        nodeCache.set(id, cached);
        nodes.set(id, cached);
      }
      return id;
    };
    const me = node("me", aiName, "self");
    if (facts.length) {
      for (const f of facts) {
        const s = f.subject_type === "self" || f.subject.toLowerCase() === "me" ? me : node(`${f.subject_type}:${f.subject.toLowerCase()}`, f.subject, kindOf(f.subject_type));
        const o = f.object_type === "self" ? me : node(`${f.object_type}:${f.object.toLowerCase()}`, f.object, kindOf(f.object_type));
        if (s !== o) links.push({ source: s, target: o, label: f.predicate });
      }
    } else {
      // No facts yet (e.g. Claude unavailable): grow from categories and sources instead.
      for (const u of uploads.filter((x) => x.status === "done").slice(0, 40)) {
        const c = node(`cat:${u.category}`, u.category, "category");
        if (!links.some((l) => l.target === c)) links.push({ source: me, target: c, label: "" });
        links.push({ source: c, target: node(`src:${u.id}`, u.kind === "journal" ? "memory" : u.filename, "source"), label: "" });
      }
    }
    return { nodes: [...nodes.values()], links };
  }, [facts, uploads, aiName, nodeCache]);

  const present = new Set(data.nodes.map((n) => n.kind));
  const height = 360;

  return (
    <div className="space-y-2">
      <div ref={wrap} className="overflow-hidden rounded-lg border bg-card" style={{ height }}>
        {data.nodes.length <= 1 ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Your knowledge graph appears as you feed your AI.</div>
        ) : (
          <ForceGraph2D
            graphData={data}
            width={width}
            height={height}
            backgroundColor="rgba(0,0,0,0)"
            cooldownTicks={120}
            nodeRelSize={4}
            linkColor={() => (dark ? "rgba(239,233,223,0.18)" : "rgba(43,40,37,0.15)")}
            linkWidth={1}
            nodeLabel={(n) => (n as GNode).label}
            linkLabel={(l) => (l as GLink).label}
            nodeCanvasObject={(n, ctx, scale) => {
              const g = n as GNode;
              const r = g.kind === "self" ? 7 : g.kind === "source" ? 3 : 5;
              ctx.beginPath();
              ctx.arc(g.x ?? 0, g.y ?? 0, r, 0, 2 * Math.PI);
              ctx.fillStyle = g.kind === "self" ? ink : g.kind === "source" ? muted : colors[g.kind];
              ctx.fill();
              ctx.lineWidth = 2 / scale; // surface ring separates overlapping marks
              ctx.strokeStyle = dark ? "#24211e" : "#f9f6ee";
              ctx.stroke();
              if (g.kind !== "source" || scale > 2.2) {
                const fontSize = Math.max(10 / scale, 2.5);
                ctx.font = `${g.kind === "self" ? 600 : 400} ${fontSize}px var(--font-geist-sans), sans-serif`;
                ctx.textAlign = "center";
                ctx.textBaseline = "top";
                ctx.fillStyle = g.kind === "source" ? muted : ink;
                ctx.fillText(g.label.length > 22 ? `${g.label.slice(0, 21)}…` : g.label, g.x ?? 0, (g.y ?? 0) + r + 2 / scale);
              }
            }}
            nodePointerAreaPaint={(n, color, ctx) => {
              ctx.fillStyle = color;
              ctx.beginPath();
              ctx.arc(n.x ?? 0, n.y ?? 0, 9, 0, 2 * Math.PI); // hit target bigger than the mark
              ctx.fill();
            }}
          />
        )}
      </div>
      {present.size > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legend">
          {LEGEND.filter((l) => present.has(l.kind)).map((l) => (
            <li key={l.kind} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: colors[l.kind] }} />{l.label}</li>
          ))}
          {present.has("source") && <li className="flex items-center gap-1.5"><span className="size-1.5 rounded-full" style={{ background: muted }} />Sources</li>}
        </ul>
      )}
    </div>
  );
}

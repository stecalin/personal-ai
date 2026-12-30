"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACCEPT_ATTR, CATEGORIES, extOf, isAllowedExt, MAX_FILE_BYTES, type Category } from "@/lib/ingest/limits";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { ImportGuide } from "./import-guide";
import { JournalForm } from "./journal-form";
import type { Job, UploadRow } from "./types";

interface Pending { id: string; file: File; category: Category; knowledge: boolean; style: boolean }

// Chats and emails only contribute messages you sent, so style is safe to default on.
const STYLE_DEFAULT_EXT = new Set(["txt", "md", "docx", "eml", "mbox", "json", "csv", "xml", "zip"]);
const fmtBytes = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
export const selectCls = "h-8 rounded-md border bg-background px-2 text-sm";

export function FeedClient({ userId, defaultAliases, initial }: { userId: string; defaultAliases: string; initial: UploadRow[] }) {
  const [supabase] = useState(createClient);
  const [uploads, setUploads] = useState<UploadRow[]>(initial);
  const [pending, setPending] = useState<Pending[]>([]);
  const [aliases, setAliases] = useState(defaultAliases);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Live status via Supabase Realtime (RLS limits events to this user's rows).
  useEffect(() => {
    const channel = supabase
      .channel("feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "uploads", filter: `user_id=eq.${userId}` }, (p) => {
        if (p.eventType === "DELETE") return setUploads((u) => u.filter((x) => x.id !== (p.old as { id: string }).id));
        const row = p.new as UploadRow;
        setUploads((u) => (u.some((x) => x.id === row.id) ? u.map((x) => (x.id === row.id ? { ...x, ...row, job: x.job } : x)) : [row, ...u]));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ingestion_jobs", filter: `user_id=eq.${userId}` }, (p) => {
        const j = p.new as Job & { upload_id: string };
        if (!j?.upload_id) return;
        setUploads((u) => u.map((x) => (x.id === j.upload_id ? { ...x, job: { status: j.status, step: j.step, progress: j.progress, error: j.error } } : x)));
      })
      .subscribe();
    // Pick up anything interrupted (e.g. a closed tab or a timeout).
    fetch("/api/jobs/run", { method: "POST", body: "{}" }).catch(() => {});
    return () => { supabase.removeChannel(channel); };
  }, [supabase, userId]);

  function addFiles(files: FileList | File[]) {
    const next: Pending[] = [];
    for (const file of Array.from(files)) {
      const ext = extOf(file.name);
      if (!isAllowedExt(ext)) { toast.error(`${file.name}: unsupported type`); continue; }
      if (file.size > MAX_FILE_BYTES) { toast.error(`${file.name}: larger than 50 MB`); continue; }
      next.push({ id: crypto.randomUUID(), file, category: "other", knowledge: true, style: STYLE_DEFAULT_EXT.has(ext) });
    }
    setPending((p) => [...p, ...next]);
  }

  const update = (id: string, patch: Partial<Pending>) => setPending((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  async function uploadAll() {
    setBusy(true);
    const aliasList = aliases.split(",").map((a) => a.trim()).filter(Boolean);
    for (const p of pending) {
      if (!p.knowledge && !p.style) { toast.error(`${p.file.name}: choose knowledge or style`); continue; }
      const safe = p.file.name.replace(/[^\w.\- ]+/g, "_").replace(/\.{2,}/g, ".").slice(-120); // ".." is rejected server-side
      const path = `${userId}/${crypto.randomUUID()}/${safe}`;
      const { error } = await supabase.storage.from("uploads").upload(path, p.file, { contentType: p.file.type || "application/octet-stream" });
      if (error) { toast.error(`${p.file.name}: ${error.message}`); continue; }
      const res = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storagePath: path, filename: p.file.name, size: p.file.size, mimeType: p.file.type, category: p.category, useForKnowledge: p.knowledge, useForStyle: p.style, aliases: aliasList }),
      });
      if (!res.ok) {
        await supabase.storage.from("uploads").remove([path]); // don't leave an orphaned file behind
        toast.error(`${p.file.name}: ${(await res.json().catch(() => ({}))).error ?? "upload failed"}`);
        continue;
      }
      setPending((list) => list.filter((x) => x.id !== p.id));
    }
    setBusy(false);
  }

  async function retry(uploadId: string) {
    const res = await fetch("/api/jobs/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uploadId }) });
    if (res.ok) toast.success("Retrying…");
    else toast.error((await res.json().catch(() => ({}))).error ?? "Couldn't retry");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Upload files</CardTitle>
            <CardDescription>Documents (.txt .md .docx .pdf), emails (.eml .mbox) and chat exports from your apps (.zip .json .csv .xml .txt) · up to 50 MB</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
              className={cn("flex w-full flex-col items-center justify-center rounded-lg border border-dashed p-10 text-center transition", drag ? "border-primary bg-primary/10" : "border-border hover:border-primary/50")}
            >
              <span className="font-medium">Drop files here or click to choose</span>
            </button>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Import from your apps</p>
              <ImportGuide onPick={() => inputRef.current?.click()} />
            </div>
            <input ref={inputRef} type="file" multiple accept={ACCEPT_ATTR} className="hidden" onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />

            {pending.length > 0 && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="aliases">Your name in these chats and emails</Label>
                  <Input id="aliases" value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="Steph, steph@example.com, stephcalin_ig" />
                  <p className="text-xs text-muted-foreground">Comma-separated. Messages you sent become writing-style samples.</p>
                </div>
                {pending.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
                    <span className="min-w-0 flex-1 truncate font-medium">{p.file.name} <span className="text-muted-foreground">· {fmtBytes(p.file.size)}</span></span>
                    <select aria-label="Category" className={selectCls} value={p.category} onChange={(e) => update(p.id, { category: e.target.value as Category })}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-primary" checked={p.knowledge} onChange={(e) => update(p.id, { knowledge: e.target.checked })} />Knowledge</label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-primary" checked={p.style} onChange={(e) => update(p.id, { style: e.target.checked })} />Writing style</label>
                    <Button variant="ghost" size="sm" onClick={() => setPending((l) => l.filter((x) => x.id !== p.id))}>Remove</Button>
                  </div>
                ))}
                <Button onClick={uploadAll} disabled={busy} className="w-full">{busy ? "Uploading…" : `Feed ${pending.length} file${pending.length > 1 ? "s" : ""}`}</Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>What it&apos;s learning</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {uploads.length === 0 && <p className="text-sm text-muted-foreground">Nothing yet. Upload a file or write a memory to get started.</p>}
            {uploads.map((u) => <UploadItem key={u.id} u={u} onRetry={() => retry(u.id)} />)}
          </CardContent>
        </Card>
      </div>
      <JournalForm />
    </div>
  );
}

function UploadItem({ u, onRetry }: { u: UploadRow; onRetry: () => void }) {
  const active = u.status === "pending" || u.status === "processing";
  const progress = u.status === "done" ? 100 : u.job?.progress ?? 0;
  const s = u.stats ?? {};
  return (
    <div className="rounded-lg border p-3 text-sm">
      <div className="flex items-center gap-2">
        <span>{u.kind === "journal" ? "📝" : u.source_type === "email" ? "✉️" : u.source_type === "chat" ? "💬" : "📄"}</span>
        <span className="min-w-0 flex-1 truncate font-medium">{u.filename}</span>
        <Badge variant="outline">{u.category}</Badge>
        <Badge variant={u.status === "error" ? "destructive" : u.status === "done" ? "secondary" : "default"}>{u.status === "processing" ? u.job?.step ?? "processing" : u.status}</Badge>
      </div>
      {active && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
      )}
      {u.status === "done" && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {s.words?.toLocaleString() ?? 0} words · {s.chunks ?? 0} memories{s.style_chunks ? ` · ${s.style_chunks} style samples` : ""}
          {s.facts_status === "done" && ` · ${s.facts} facts`}
          {s.facts_status === "claude_unavailable" && " · facts paused (Claude unavailable)"}
          {s.truncated && " · very large file, only the first part was used"}
        </p>
      )}
      {u.status === "error" && (
        <div className="mt-1.5 flex items-center gap-2 text-xs text-destructive">
          <span className="flex-1">{u.error ?? u.job?.error}</span>
          <Button size="sm" variant="outline" onClick={onRetry}>Retry</Button>
        </div>
      )}
    </div>
  );
}

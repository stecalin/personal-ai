"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { TEMPLATES, type AdjustmentId, type TemplateId } from "@/lib/ai/studio";
import { cn } from "@/lib/utils";

export function Studio() {
  const [template, setTemplate] = useState<TemplateId>("email");
  const [instruction, setInstruction] = useState("");
  const [incoming, setIncoming] = useState("");
  const [output, setOutput] = useState("");
  const [original, setOriginal] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState<1 | -1 | null>(null);

  async function generate(adjust?: AdjustmentId) {
    if (instruction.trim().length < 2 || busy) return;
    setBusy(true);
    setNotice(null);
    setRating(null);
    const previous = adjust ? output : undefined;
    setOutput("");
    let text = "";
    try {
      const res = await fetch("/api/write", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template, instruction, incoming: template === "reply" ? incoming : undefined, previous, adjust: previous ? adjust : undefined }),
      });
      if (!res.ok || !res.body) { setNotice((await res.json().catch(() => ({}))).error ?? "Something went wrong"); return; }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.type === "text") { text += ev.delta; setOutput(text); }
          else if (ev.type === "unavailable" || ev.type === "error") { setNotice(ev.message); if (previous) setOutput(previous); }
        }
      }
      if (text) setOriginal(text);
    } catch {
      setNotice("Connection lost. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function feedback(patch: { rating?: 1 | -1; edited?: string }) {
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "studio", template, instruction, output: original, rating: patch.rating ?? rating, edited: patch.edited }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(json.error ?? "Couldn't save feedback");
    if (patch.edited) { toast.success(json.savedAsSample ? "Saved. Your style will learn from this edit." : "Saved"); setOriginal(patch.edited); }
  }

  const edited = !!original && output !== original;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1 rounded-full border p-0.5 text-sm w-fit">
        {(Object.keys(TEMPLATES) as TemplateId[]).map((t) => (
          <button key={t} type="button" onClick={() => setTemplate(t)}
            className={cn("rounded-full px-3 py-1 transition", template === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
            {TEMPLATES[t].label}
          </button>
        ))}
      </div>

      {template === "reply" && (
        <Textarea value={incoming} onChange={(e) => setIncoming(e.target.value)} rows={5} maxLength={10000} placeholder="Paste the email you're replying to…" />
      )}
      <div className="flex items-end gap-2 rounded-2xl border bg-card p-2">
        <Textarea value={instruction} onChange={(e) => setInstruction(e.target.value)} rows={2} maxLength={2000}
          placeholder="e.g. tell my landlord the sink is broken, polite but firm"
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) generate(); }}
          className="min-h-12 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0" />
        <Button onClick={() => generate()} disabled={busy || instruction.trim().length < 2}>{busy ? "Writing…" : "Write"}</Button>
      </div>

      {notice && <p className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm">{notice}</p>}

      {(output || (busy && !notice)) && (
        <div className="space-y-3">
          <Textarea value={output} onChange={(e) => setOutput(e.target.value)} rows={12} placeholder={busy ? "Writing…" : ""}
            className="min-h-64 bg-card leading-relaxed" aria-label="Draft" />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" disabled={!output} onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied"); }}>Copy</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => generate("regenerate")}>Regenerate</Button>
            <Button size="sm" variant="ghost" disabled={busy || !output} onClick={() => generate("more_like_me")}>More like me</Button>
            <Button size="sm" variant="ghost" disabled={busy || !output} onClick={() => generate("more_formal")}>More formal</Button>
            <Button size="sm" variant="ghost" disabled={busy || !output} onClick={() => generate("shorter")}>Shorter</Button>
            <span className="flex-1" />
            {edited && <Button size="sm" onClick={() => feedback({ edited: output })}>Save my edit</Button>}
            {([1, -1] as const).map((r) => (
              <button key={r} type="button" aria-label={r === 1 ? "Good" : "Not like me"} disabled={!original}
                onClick={() => { setRating(r); feedback({ rating: r }); }}
                className={cn("rounded-md px-2 py-1 text-base transition disabled:opacity-40", rating === r ? "bg-muted" : "opacity-60 hover:opacity-100")}>
                {r === 1 ? "👍" : "👎"}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

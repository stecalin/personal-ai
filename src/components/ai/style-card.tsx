import type { StyleProfile } from "@/lib/style/refresh";

export function StyleCard({ profile, sampleCount }: { profile: StyleProfile | null; sampleCount: number }) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-medium">Your style</h2>
        <span className="text-xs text-muted-foreground">{sampleCount} sample{sampleCount === 1 ? "" : "s"}</span>
      </div>
      {!profile || !profile.lines.length ? (
        <p className="text-sm text-muted-foreground">Upload emails you sent, chats or your own writing with &quot;Writing style&quot; ticked, and your style appears here.</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {profile.llm && <li>Tone: {profile.llm.tone}.</li>}
          {profile.lines.map((l) => <li key={l} className="text-muted-foreground">{l}</li>)}
          {profile.llm?.quirks.map((q) => <li key={q} className="text-muted-foreground">{q}</li>)}
        </ul>
      )}
    </section>
  );
}

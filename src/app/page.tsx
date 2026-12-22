import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getUser } from "@/lib/auth";

const STEPS = [
  { n: "01", title: "Make it yours", body: "Name your AI, pick a look and a starting base: everyday, math, science or English." },
  { n: "02", title: "Feed it your life", body: "Upload writing, emails, chats and notes, or just tell it memories. Watch it learn in real time." },
  { n: "03", title: "Talk, or let it be you", body: "Ask about your own life, or have it draft emails and texts that sound like you." },
];

export default async function Home() {
  const user = process.env.NEXT_PUBLIC_SUPABASE_URL ? await getUser() : null;
  const cta = user ? (
    <Button size="lg" nativeButton={false} render={<Link href="/dashboard" />}>Open my AI</Button>
  ) : (
    <>
      <Button size="lg" nativeButton={false} render={<Link href="/signup" />}>Build yours</Button>
      <Button size="lg" variant="ghost" nativeButton={false} render={<Link href="/login" />}>Log in</Button>
    </>
  );
  return (
    <main className="mx-auto w-full max-w-3xl px-6">
      <nav className="flex items-center justify-between py-6 text-sm">
        <span className="font-medium">MyAI</span>
        <div className="flex gap-5 text-muted-foreground">
          <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
          {!user && <Link href="/login" className="hover:text-foreground">Log in</Link>}
        </div>
      </nav>

      <section className="space-y-8 py-20 sm:py-28">
        <h1 className="max-w-xl text-5xl font-medium leading-[1.05] tracking-tight sm:text-6xl">Build an AI that knows you.</h1>
        <p className="max-w-md text-lg text-muted-foreground">Feed it your writing, messages and memories. It learns your life and your voice, and you can watch it grow.</p>
        <div className="flex flex-wrap gap-3">{cta}</div>
      </section>

      {/* A quiet preview of a profile, built from plain markup. */}
      <section aria-hidden className="rounded-3xl border bg-card p-6 sm:p-8">
        <div className="flex items-center gap-5">
          <div className="relative size-20 shrink-0">
            <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90"><circle cx="60" cy="60" r="52" fill="none" strokeWidth="5" className="stroke-muted" /><circle cx="60" cy="60" r="52" fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-primary" strokeDasharray="327" strokeDashoffset="110" /></svg>
            <span className="absolute inset-2.5 flex items-center justify-center rounded-full bg-background text-3xl">🌱</span>
          </div>
          <div className="space-y-1 text-sm">
            <p className="font-medium">@steveai</p>
            <p className="text-muted-foreground">Lv 4 Learner · 1,204 memories · 87 facts</p>
            <p>You sign off with &quot;Best,&quot; and use &quot;!!&quot; a lot.</p>
          </div>
        </div>
        <div className="mt-6 columns-2 gap-3 sm:columns-3">
          {["My dog's name is Max 🐶", "Grew up in Brooklyn, moved to Boston for college.", "Hey Dana, the sink is leaking again!! Could someone come by this week? Best, Steve", "Climbing gym every Tuesday", "Goal: run a half marathon in the spring"].map((t, i) => (
            <p key={i} className="mb-3 break-inside-avoid rounded-2xl bg-background p-4 text-sm">{t}</p>
          ))}
        </div>
      </section>

      <section className="grid gap-10 py-24 sm:grid-cols-3">
        {STEPS.map((s) => (
          <div key={s.n} className="space-y-2">
            <p className="text-xs text-muted-foreground">{s.n}</p>
            <h2 className="font-medium">{s.title}</h2>
            <p className="text-sm text-muted-foreground">{s.body}</p>
          </div>
        ))}
      </section>

      <section className="space-y-3 border-t py-16">
        <h2 className="font-medium">Private by design</h2>
        <p className="max-w-lg text-sm text-muted-foreground">
          Your data is locked to your account, never sold, and free of trackers. Export it or delete everything anytime. MyAI is for building an AI of yourself, not of anyone else.{" "}
          <Link href="/privacy" className="text-foreground underline underline-offset-4">How it works</Link>
        </p>
      </section>

      <section className="flex flex-col items-start gap-5 py-20">
        <p className="text-2xl font-medium tracking-tight">Start with one memory.</p>
        <div className="flex flex-wrap gap-3">{cta}</div>
      </section>
      <footer className="border-t py-8 text-xs text-muted-foreground">MyAI · <Link href="/privacy" className="hover:text-foreground">Privacy</Link></footer>
    </main>
  );
}

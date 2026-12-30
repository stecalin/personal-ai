"use client";
import { useActionState, useState } from "react";
import { AIAvatar } from "@/components/ai/ai-avatar";
import { AppearancePicker, type Appearance } from "@/components/ai/appearance-picker";
import { BasePicker } from "@/components/ai/base-picker";
import { ThemeScope } from "@/components/ai/theme-scope";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { BaseId } from "@/lib/bases";
import { createAI, type OnboardState } from "./actions";

export function OnboardingForm({ defaultName }: { defaultName: string }) {
  const [state, action, pending] = useActionState<OnboardState, FormData>(createAI, {});
  const [name, setName] = useState(defaultName);
  const [look, setLook] = useState<Appearance>({ avatar: "cat:mochi", color: "ink", bg: "cream" });
  const [base, setBase] = useState<BaseId>("regular");
  const [consent, setConsent] = useState(false);

  return (
    // The whole page previews the chosen background + accent live.
    <ThemeScope bg={look.bg} accent={look.color} className="min-h-screen">
      <main className="mx-auto w-full max-w-xl px-6 py-16">
        <form action={action} className="space-y-12">
          <input type="hidden" name="avatar" value={look.avatar} />
          <input type="hidden" name="color" value={look.color} />
          <input type="hidden" name="bg" value={look.bg} />
          <input type="hidden" name="base" value={base} />

          <header className="space-y-6">
            <AIAvatar avatar={look.avatar} className="size-14 text-3xl" />
            <div className="space-y-1">
              <h1 className="text-2xl font-medium tracking-tight">Make your AI</h1>
              <p className="text-muted-foreground">A name, a look, and a starting point.</p>
            </div>
            <Input name="name" aria-label="Name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} required
              className="h-12 border-0 border-b bg-transparent px-0 text-xl shadow-none focus-visible:ring-0 rounded-none" />
          </header>

          <section className="space-y-4">
            <h2 className="text-sm font-medium">Look</h2>
            <AppearancePicker value={look} onChange={setLook} />
          </section>

          <section className="space-y-4">
            <div>
              <h2 className="text-sm font-medium">Starting base</h2>
              <p className="text-sm text-muted-foreground">Your memories and style sit on top. Change it anytime.</p>
            </div>
            <BasePicker value={base} onChange={setBase} />
          </section>

          <section className="space-y-3 border-t pt-6">
            <p className="text-sm text-muted-foreground">MyAI is for building an AI of yourself, not for impersonating other people. <a href="/privacy" target="_blank" className="underline underline-offset-4">How your data is handled</a>.</p>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="consent" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 accent-primary" required />
              <span>I confirm this AI is based on myself and the data I upload is mine or I have permission to use it.</span>
            </label>
          </section>

          {state.error && <p className="text-sm text-destructive">{state.error}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={!consent || pending}>
            {pending ? "Creating…" : `Create ${name || "my AI"}`}
          </Button>
        </form>
      </main>
    </ThemeScope>
  );
}

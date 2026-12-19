"use client";
import { useActionState, useState } from "react";
import { AIAvatar } from "@/components/ai/ai-avatar";
import { BasePicker } from "@/components/ai/base-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AVATARS, COLORS, type ColorId } from "@/lib/avatars";
import type { BaseId } from "@/lib/bases";
import { cn } from "@/lib/utils";
import { createAI, type OnboardState } from "./actions";

export function OnboardingForm({ defaultName }: { defaultName: string }) {
  const [state, action, pending] = useActionState<OnboardState, FormData>(createAI, {});
  const [name, setName] = useState(defaultName);
  const [avatar, setAvatar] = useState<string>(AVATARS[0]);
  const [color, setColor] = useState<ColorId>("violet");
  const [base, setBase] = useState<BaseId>("regular");
  const [consent, setConsent] = useState(false);

  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="avatar" value={avatar} />
      <input type="hidden" name="color" value={color} />
      <input type="hidden" name="base" value={base} />

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">1. Name your AI</h2>
        <div className="flex items-center gap-3">
          <AIAvatar avatar={avatar} color={color} className="size-14 text-3xl" />
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} required />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">2. Pick a look</h2>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a) => (
            <button key={a} type="button" aria-label={`Avatar ${a}`} onClick={() => setAvatar(a)}
              className={cn("size-10 rounded-lg border text-xl", avatar === a ? "border-primary bg-primary/10" : "border-border")}>
              {a}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          {(Object.keys(COLORS) as ColorId[]).map((c) => (
            <button key={c} type="button" aria-label={`Color ${c}`} onClick={() => setColor(c)}
              className={cn("size-8 rounded-full bg-gradient-to-br", COLORS[c], color === c && "ring-2 ring-offset-2 ring-offset-background ring-primary")} />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">3. Choose a starting base</h2>
        <p className="text-sm text-muted-foreground">Your memories and writing style sit on top of whichever base you pick. You can change it later.</p>
        <BasePicker value={base} onChange={setBase} />
      </section>

      <section className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
        <p className="text-sm text-muted-foreground">
          MyAI is for building an AI of <strong className="text-foreground">yourself</strong>. Don&apos;t use it to impersonate other people.
        </p>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="consent" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 accent-primary" required />
          <span>I confirm this AI is based on myself and the data I upload is mine or I have permission to use it.</span>
        </label>
      </section>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={!consent || pending}>
        {pending ? "Bringing it to life…" : `Create ${name || "my AI"}`}
      </Button>
    </form>
  );
}

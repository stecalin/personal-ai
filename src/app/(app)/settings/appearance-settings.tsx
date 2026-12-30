"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { AppearancePicker, type Appearance } from "@/components/ai/appearance-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateAppearance } from "./actions";

export function AppearanceSettings({ initial, initialName, level }: { initial: Appearance; initialName: string; level: number }) {
  const [look, setLook] = useState(initial);
  const [name, setName] = useState(initialName);
  const [pending, start] = useTransition();
  const dirty = name !== initialName || look.avatar !== initial.avatar || look.color !== initial.color || look.bg !== initial.bg;
  return (
    <div className="space-y-5">
      <Input aria-label="Name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="max-w-xs" />
      <AppearancePicker value={look} onChange={setLook} level={level} />
      <Button disabled={!dirty || pending} onClick={() => start(async () => {
        const res = await updateAppearance({ ...look, name });
        if (res.error) toast.error(res.error); else toast.success("Saved");
      })}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </div>
  );
}

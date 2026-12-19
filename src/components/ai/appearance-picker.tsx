"use client";
import { ACCENTS, AVATARS, BACKGROUNDS, type AccentId, type BackgroundId } from "@/lib/avatars";
import { cn } from "@/lib/utils";

export interface Appearance { avatar: string; color: AccentId; bg: BackgroundId }

function Swatch({ color, label, selected, onClick }: { color: string; label: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={selected} title={label}
      className={cn("size-8 rounded-full border border-black/10 transition", selected ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "hover:scale-105")}
      style={{ background: color }} />
  );
}

export function AppearancePicker({ value, onChange }: { value: Appearance; onChange: (v: Appearance) => void }) {
  const set = (patch: Partial<Appearance>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Avatar</p>
        <div className="flex flex-wrap gap-1.5">
          {AVATARS.map((a) => (
            <button key={a} type="button" aria-label={`Avatar ${a}`} aria-pressed={value.avatar === a} onClick={() => set({ avatar: a })}
              className={cn("size-9 rounded-lg text-lg transition", value.avatar === a ? "bg-primary/12 ring-1 ring-primary/40" : "hover:bg-muted")}>
              {a}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Background</p>
        <div className="flex flex-wrap gap-2.5">
          {(Object.keys(BACKGROUNDS) as BackgroundId[]).map((b) => (
            <Swatch key={b} color={BACKGROUNDS[b].swatch} label={BACKGROUNDS[b].label} selected={value.bg === b} onClick={() => set({ bg: b })} />
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Accent</p>
        <div className="flex flex-wrap gap-2.5">
          {(Object.keys(ACCENTS) as AccentId[]).map((c) => (
            <Swatch key={c} color={ACCENTS[c].swatch} label={ACCENTS[c].label} selected={value.color === c} onClick={() => set({ color: c })} />
          ))}
        </div>
      </div>
    </div>
  );
}

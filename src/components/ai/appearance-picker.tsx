"use client";
import { Lock } from "lucide-react";
import { CatAvatar } from "@/components/ai/cat-avatar";
import {
  ACCENTS, AVATARS, BACKGROUNDS, CATS, accentLevel, avatarLevel, backgroundLevel,
  type AccentId, type BackgroundId, type CatId,
} from "@/lib/avatars";
import { cn } from "@/lib/utils";

export interface Appearance { avatar: string; color: AccentId; bg: BackgroundId }

const LockBadge = ({ level }: { level: number }) => (
  <span className="absolute -bottom-1 -right-1 flex items-center gap-0.5 rounded-full border bg-background px-1 text-[9px] font-medium leading-4 text-muted-foreground">
    <Lock className="size-2.5" />{level}
  </span>
);

function Swatch({ color, label, selected, locked, onClick }: { color: string; label: string; selected: boolean; locked: number | null; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={!!locked} aria-label={locked ? `${label}, unlocks at level ${locked}` : label} aria-pressed={selected}
      title={locked ? `${label} · unlocks at Level ${locked}` : label}
      className={cn("relative size-8 rounded-full border border-black/10 transition", selected ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : !locked && "hover:scale-105", locked && "cursor-not-allowed opacity-45 saturate-50")}
      style={{ background: color }}>
      {locked && <LockBadge level={locked} />}
    </button>
  );
}

/** Avatar, background and accent pickers. Items above `level` show as locked. */
export function AppearancePicker({ value, onChange, level = 1 }: { value: Appearance; onChange: (v: Appearance) => void; level?: number }) {
  const set = (patch: Partial<Appearance>) => onChange({ ...value, ...patch });
  const lockedAt = (need: number) => (need > level ? need : null);
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Cats <span className="text-xs">· more unlock as your AI levels up</span></p>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CATS) as CatId[]).map((id) => {
            const v = `cat:${id}`, locked = lockedAt(avatarLevel(v));
            return (
              <button key={id} type="button" onClick={() => set({ avatar: v })} disabled={!!locked} aria-pressed={value.avatar === v}
                aria-label={locked ? `${CATS[id].label} cat, unlocks at level ${locked}` : `${CATS[id].label} cat`} title={locked ? `${CATS[id].label} · unlocks at Level ${locked}` : CATS[id].label}
                className={cn("relative grid size-12 place-items-center rounded-2xl transition",
                  value.avatar === v ? "bg-primary/12 ring-1 ring-primary/50" : !locked && "hover:-translate-y-0.5 hover:bg-muted",
                  locked && "cursor-not-allowed")}>
                <CatAvatar id={id} className={cn("size-10", locked && "opacity-35 grayscale")} />
                {locked && <LockBadge level={locked} />}
              </button>
            );
          })}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Classic</p>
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
            <Swatch key={b} color={BACKGROUNDS[b].swatch} label={BACKGROUNDS[b].label} selected={value.bg === b} locked={lockedAt(backgroundLevel(b))} onClick={() => set({ bg: b })} />
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Accent</p>
        <div className="flex flex-wrap gap-2.5">
          {(Object.keys(ACCENTS) as AccentId[]).map((c) => (
            <Swatch key={c} color={ACCENTS[c].swatch} label={ACCENTS[c].label} selected={value.color === c} locked={lockedAt(accentLevel(c))} onClick={() => set({ color: c })} />
          ))}
        </div>
      </div>
    </div>
  );
}

"use client";
import { BASE_LIST, type BaseId } from "@/lib/bases";
import { cn } from "@/lib/utils";

export function BasePicker({ value, onChange }: { value: BaseId; onChange: (b: BaseId) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Starting base">
      {BASE_LIST.map((b) => (
        <button
          key={b.id}
          type="button"
          role="radio"
          aria-checked={value === b.id}
          onClick={() => onChange(b.id)}
          className={cn(
            "rounded-xl border p-4 text-left transition hover:border-primary/60",
            value === b.id ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "border-border",
          )}
        >
          <div className="text-2xl">{b.emoji}</div>
          <div className="mt-2 font-medium">{b.name}</div>
          <div className="text-sm text-muted-foreground">{b.tagline}</div>
        </button>
      ))}
    </div>
  );
}

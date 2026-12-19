import { BACKGROUNDS, isAccentId, isBackgroundId } from "@/lib/avatars";
import { cn } from "@/lib/utils";

/** Applies an AI's background + accent to everything inside it. */
export function ThemeScope({ bg, accent, className, children }: { bg: string; accent: string; className?: string; children: React.ReactNode }) {
  const b = isBackgroundId(bg) ? bg : "cream";
  const a = isAccentId(accent) ? accent : "ink";
  return (
    <div data-bg={b} data-accent={a} className={cn(BACKGROUNDS[b].dark && "dark", "flex flex-1 flex-col bg-background text-foreground transition-colors", className)}>
      {children}
    </div>
  );
}

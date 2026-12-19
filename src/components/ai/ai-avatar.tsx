import { cn } from "@/lib/utils";

/** Emoji on a soft accent-tinted circle (uses the surrounding ThemeScope's --primary). */
export function AIAvatar({ avatar, className }: { avatar: string; color?: string; className?: string }) {
  return (
    <div className={cn("flex size-10 items-center justify-center rounded-full bg-primary/12 text-xl ring-1 ring-primary/25", className)}>
      {avatar}
    </div>
  );
}

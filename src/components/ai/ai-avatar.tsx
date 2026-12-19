import { COLORS, isColorId } from "@/lib/avatars";
import { cn } from "@/lib/utils";

export function AIAvatar({ avatar, color, className }: { avatar: string; color: string; className?: string }) {
  return (
    <div className={cn("flex size-10 items-center justify-center rounded-full bg-gradient-to-br text-xl shadow-lg", COLORS[isColorId(color) ? color : "violet"], className)}>
      {avatar}
    </div>
  );
}

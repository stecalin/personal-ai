import { CatAvatar } from "@/components/ai/cat-avatar";
import { isCatAvatar, type CatId } from "@/lib/avatars";
import { cn } from "@/lib/utils";

/** Emoji or costume cat on a soft accent-tinted circle (uses the surrounding ThemeScope's --primary). */
export function AIAvatar({ avatar, className }: { avatar: string; color?: string; className?: string }) {
  return (
    <div className={cn("flex size-10 items-center justify-center overflow-hidden rounded-full bg-primary/12 text-xl ring-1 ring-primary/25", className)}>
      {isCatAvatar(avatar) ? <CatAvatar id={avatar.slice(4) as CatId} className="size-[88%] translate-y-[3%]" /> : avatar}
    </div>
  );
}

/** Just the emoji or cat, no circle (for places with their own frame). */
export function AvatarGlyph({ avatar, className }: { avatar: string; className?: string }) {
  return isCatAvatar(avatar)
    ? <CatAvatar id={avatar.slice(4) as CatId} className={cn("size-[1.4em]", className)} />
    : <span className={className}>{avatar}</span>;
}

import { cn } from "@/lib/utils";

const TINTS = ["#F3D9CF", "#DCE8D5", "#D8E3F0", "#EBDCEB", "#F4E6C6", "#D9EEE9", "#EADFD3", "#E4E0F4"];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts.at(-1)![0] : "")).toUpperCase();
}

/** Soft pastel circle with initials, color stable per name. */
export function PersonAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <div className={cn("grid size-12 shrink-0 place-items-center rounded-full text-sm font-medium text-black/70", className)}
      style={{ background: TINTS[hash(name.toLowerCase()) % TINTS.length] }} aria-hidden>
      {initials(name)}
    </div>
  );
}

export const PLATFORM_EMOJI: Record<string, string> = {
  instagram: "📸", messenger: "💬", whatsapp: "🟢", telegram: "✈️", discord: "🎮", imessage: "🍏", sms: "📱", email: "✉️", chat: "💬",
};

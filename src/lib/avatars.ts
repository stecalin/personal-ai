export const AVATARS = ["🤖", "🧠", "✨", "🦊", "🐙", "🌙", "🔮", "🚀", "🌱", "🐱", "🦉", "⚡"] as const;

/** Full class names so Tailwind can see them. */
export const COLORS = {
  violet: "from-violet-500 to-fuchsia-500",
  cyan: "from-cyan-500 to-blue-500",
  emerald: "from-emerald-500 to-teal-500",
  amber: "from-amber-500 to-orange-500",
  rose: "from-rose-500 to-pink-500",
  slate: "from-slate-500 to-zinc-600",
} as const;
export type ColorId = keyof typeof COLORS;
export const isColorId = (v: unknown): v is ColorId => typeof v === "string" && v in COLORS;
export const isAvatar = (v: unknown): v is (typeof AVATARS)[number] => AVATARS.includes(v as never);

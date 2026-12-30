/** Appearance options and what level unlocks each one. Kept in sync with unlock_level() in the database. */
export const AVATARS = ["🤖", "🧠", "✨", "🦊", "🐙", "🌙", "🔮", "🚀", "🌱", "🐱", "🦉", "⚡"] as const;

/** Original costume cats (art in components/ai/cat-avatar.tsx). Stored as "cat:<id>". */
export const CATS = {
  mochi: { label: "Mochi", level: 1 },
  tabby: { label: "Tabby", level: 1 },
  kuro: { label: "Kuro", level: 1 },
  toast: { label: "Toast", level: 2 },
  berry: { label: "Berry", level: 3 },
  frog: { label: "Ribbit", level: 4 },
  bee: { label: "Buzz", level: 5 },
  shroom: { label: "Shroom", level: 6 },
  chef: { label: "Chef", level: 7 },
  bunny: { label: "Bun", level: 8 },
  wizard: { label: "Wizard", level: 9 },
  crown: { label: "Royal", level: 10 },
} as const;
export type CatId = keyof typeof CATS;
export const CAT_AVATARS = (Object.keys(CATS) as CatId[]).map((id) => `cat:${id}` as const);

/** Accent colors (stored in ais.color). Swatches are for pickers; real theming is CSS vars in globals.css. */
export const ACCENTS = {
  ink: { label: "Ink", swatch: "#2B2825", level: 1 },
  clay: { label: "Clay", swatch: "#C0674A", level: 1 },
  sage: { label: "Sage", swatch: "#6E8B6A", level: 1 },
  ocean: { label: "Ocean", swatch: "#3F6A9E", level: 1 },
  plum: { label: "Plum", swatch: "#8A4A78", level: 1 },
  gold: { label: "Gold", swatch: "#C99A3D", level: 1 },
  berry: { label: "Berry", swatch: "#D2546E", level: 2 },
  matcha: { label: "Matcha", swatch: "#7A9A3A", level: 4 },
  tangerine: { label: "Tangerine", swatch: "#E07B39", level: 6 },
  lilac: { label: "Lilac", swatch: "#9C7BD3", level: 8 },
} as const;
export type AccentId = keyof typeof ACCENTS;

/** Backgrounds (stored in ais.theme_bg). Cream is the default. */
export const BACKGROUNDS = {
  cream: { label: "Cream", swatch: "#F9F6EE", dark: false, level: 1 },
  paper: { label: "Paper", swatch: "#FEFEFD", dark: false, level: 1 },
  sand: { label: "Sand", swatch: "#EFE7D6", dark: false, level: 1 },
  sage: { label: "Sage", swatch: "#E8EFE4", dark: false, level: 1 },
  mist: { label: "Mist", swatch: "#EEF2F7", dark: false, level: 1 },
  blush: { label: "Blush", swatch: "#F8ECE9", dark: false, level: 1 },
  ink: { label: "Night", swatch: "#24211E", dark: true, level: 1 },
  butter: { label: "Butter", swatch: "#FBF3D5", dark: false, level: 2 },
  peach: { label: "Peach", swatch: "#FBE4D6", dark: false, level: 3 },
  lilac: { label: "Lilac", swatch: "#EFE9F8", dark: false, level: 5 },
  sky: { label: "Sky", swatch: "#E3F0FA", dark: false, level: 6 },
  sakura: { label: "Sakura", swatch: "radial-gradient(circle at 30% 30%, #F7C9D7 0 18%, transparent 19%), radial-gradient(circle at 70% 65%, #F7C9D7 0 14%, transparent 15%), #FCEFF3", dark: false, level: 7 },
  starry: { label: "Starry", swatch: "radial-gradient(circle at 30% 35%, #FFF6C9 0 7%, transparent 8%), radial-gradient(circle at 68% 62%, #FFF6C9 0 5%, transparent 6%), #1E2340", dark: true, level: 9 },
} as const;
export type BackgroundId = keyof typeof BACKGROUNDS;

export const isAccentId = (v: unknown): v is AccentId => typeof v === "string" && v in ACCENTS;
export const isBackgroundId = (v: unknown): v is BackgroundId => typeof v === "string" && v in BACKGROUNDS;
export const isCatAvatar = (v: unknown): v is `cat:${CatId}` => typeof v === "string" && v.startsWith("cat:") && v.slice(4) in CATS;
export const isAvatar = (v: unknown): v is string => isCatAvatar(v) || AVATARS.includes(v as never);

/** Level needed for an avatar / accent / background (1 = available from the start). */
export const avatarLevel = (v: string) => (isCatAvatar(v) ? CATS[v.slice(4) as CatId].level : 1);
export const accentLevel = (v: AccentId) => ACCENTS[v].level;
export const backgroundLevel = (v: BackgroundId) => BACKGROUNDS[v].level;

/** What reaching `level` unlocks, for level-up messages and the level journey. */
export function unlocksAt(level: number): { kind: "cat" | "accent" | "background"; id: string; label: string }[] {
  return [
    ...(Object.keys(CATS) as CatId[]).filter((k) => CATS[k].level === level).map((k) => ({ kind: "cat" as const, id: `cat:${k}`, label: `${CATS[k].label} cat` })),
    ...(Object.keys(BACKGROUNDS) as BackgroundId[]).filter((k) => BACKGROUNDS[k].level === level).map((k) => ({ kind: "background" as const, id: k, label: `${BACKGROUNDS[k].label} theme` })),
    ...(Object.keys(ACCENTS) as AccentId[]).filter((k) => ACCENTS[k].level === level).map((k) => ({ kind: "accent" as const, id: k, label: `${ACCENTS[k].label} accent` })),
  ];
}

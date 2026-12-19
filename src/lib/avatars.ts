export const AVATARS = ["🤖", "🧠", "✨", "🦊", "🐙", "🌙", "🔮", "🚀", "🌱", "🐱", "🦉", "⚡"] as const;

/** Accent colors (stored in ais.color). Swatches are for pickers; real theming is CSS vars in globals.css. */
export const ACCENTS = {
  ink: { label: "Ink", swatch: "#2B2825" },
  clay: { label: "Clay", swatch: "#C0674A" },
  sage: { label: "Sage", swatch: "#6E8B6A" },
  ocean: { label: "Ocean", swatch: "#3F6A9E" },
  plum: { label: "Plum", swatch: "#8A4A78" },
  gold: { label: "Gold", swatch: "#C99A3D" },
} as const;
export type AccentId = keyof typeof ACCENTS;

/** Backgrounds (stored in ais.theme_bg). Cream is the default. */
export const BACKGROUNDS = {
  cream: { label: "Cream", swatch: "#F9F6EE", dark: false },
  paper: { label: "Paper", swatch: "#FEFEFD", dark: false },
  sand: { label: "Sand", swatch: "#EFE7D6", dark: false },
  sage: { label: "Sage", swatch: "#E8EFE4", dark: false },
  mist: { label: "Mist", swatch: "#EEF2F7", dark: false },
  blush: { label: "Blush", swatch: "#F8ECE9", dark: false },
  ink: { label: "Night", swatch: "#24211E", dark: true },
} as const;
export type BackgroundId = keyof typeof BACKGROUNDS;

export const isAccentId = (v: unknown): v is AccentId => typeof v === "string" && v in ACCENTS;
export const isBackgroundId = (v: unknown): v is BackgroundId => typeof v === "string" && v in BACKGROUNDS;
export const isAvatar = (v: unknown): v is (typeof AVATARS)[number] => AVATARS.includes(v as never);

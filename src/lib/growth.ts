export const LEVELS = [
  { level: 1, name: "Newborn", xp: 0 },
  { level: 2, name: "Toddler", xp: 50 },
  { level: 3, name: "Curious", xp: 150 },
  { level: 4, name: "Learner", xp: 400 },
  { level: 5, name: "Apprentice", xp: 800 },
  { level: 6, name: "Companion", xp: 1500 },
  { level: 7, name: "Confidant", xp: 3000 },
  { level: 8, name: "Kindred", xp: 6000 },
  { level: 9, name: "Mirror", xp: 10000 },
  { level: 10, name: "Twin", xp: 20000 },
] as const;

export function levelForXp(xp: number) {
  let current: (typeof LEVELS)[number] = LEVELS[0];
  for (const l of LEVELS) if (xp >= l.xp) current = l;
  const next = LEVELS.find((l) => l.level === current.level + 1) ?? null;
  return { ...current, next, progress: next ? (xp - current.xp) / (next.xp - current.xp) : 1 };
}

/** XP rules (kept simple and visible to users). */
export const XP = {
  upload: 10,
  perHundredWords: 1,
  maxWordsXpPerUpload: 300,
  fact: 3,
  journal: 5,
  feedback: 2,
} as const;

export interface GrowthStats {
  memories: number; facts: number; emails: number; words: number; uploads: number;
  style_samples: number; style_sources: number; conversations: number;
  thumbs_up: number; thumbs_down: number; coverage: Record<string, number>;
}

/**
 * Writing-style match score (0-100) — an estimate, not a measurement:
 * 50 pts for sample volume (saturates at 50 samples), 25 for variety of sources (10),
 * 25 for the 👍 rate (neutral 50% until rated).
 */
export function styleMatchScore(s: Pick<GrowthStats, "style_samples" | "style_sources" | "thumbs_up" | "thumbs_down">) {
  if (!s.style_samples) return 0;
  const volume = Math.min(1, s.style_samples / 50) * 50;
  const variety = Math.min(1, s.style_sources / 10) * 25;
  const rated = s.thumbs_up + s.thumbs_down;
  const approval = (rated ? s.thumbs_up / rated : 0.5) * 25;
  return Math.round(volume + variety + approval);
}

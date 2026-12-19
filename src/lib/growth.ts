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

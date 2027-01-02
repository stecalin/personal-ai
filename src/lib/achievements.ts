import type { GrowthStats } from "@/lib/growth";

/** Extra counts from the achievement_stats RPC. */
export interface AchievementStats {
  people: number; named: number; platforms: number; journals: number; best_streak: number;
  messages: number; pinned: number; studio: number; categories: number;
}
export type AllStats = GrowthStats & AchievementStats & { level: number };

export type Tier = "bronze" | "silver" | "gold";
export interface Achievement {
  key: string; emoji: string; title: string; desc: string; tier: Tier; goal: number;
  value: (s: AllStats) => number;
}

const a = (key: string, emoji: string, title: string, desc: string, tier: Tier, goal: number, value: Achievement["value"]): Achievement =>
  ({ key, emoji, title, desc, tier, goal, value });

/** Order = display order. Keys are stored in the database: never rename one. */
export const ACHIEVEMENTS: Achievement[] = [
  a("first_upload", "📥", "First memory", "Upload your first file", "bronze", 1, (s) => s.uploads),
  a("uploads_10", "🗂️", "Collector", "Upload 10 files", "silver", 10, (s) => s.uploads),
  a("uploads_50", "🏛️", "Archivist", "Upload 50 files", "gold", 50, (s) => s.uploads),
  a("words_10k", "✍️", "Storyteller", "Share 10,000 words", "bronze", 10_000, (s) => s.words),
  a("words_100k", "📚", "Novelist", "Share 100,000 words", "gold", 100_000, (s) => s.words),
  a("journal_1", "📓", "Dear diary", "Write your first journal entry", "bronze", 1, (s) => s.journals),
  a("streak_3", "🔥", "Warming up", "Journal 3 days in a row", "bronze", 3, (s) => s.best_streak),
  a("streak_7", "🌟", "Week of words", "Journal 7 days in a row", "silver", 7, (s) => s.best_streak),
  a("streak_30", "🏆", "Habit formed", "Journal 30 days in a row", "gold", 30, (s) => s.best_streak),
  a("people_10", "🦋", "Social butterfly", "Meet 10 people in your uploads", "bronze", 10, (s) => s.people),
  a("people_50", "🎉", "Popular", "Meet 50 people in your uploads", "silver", 50, (s) => s.people),
  a("people_named", "🏷️", "Name tags", "Add a relation or note to 5 people", "bronze", 5, (s) => s.named),
  a("platforms_3", "🌐", "Everywhere at once", "Import chats from 3 different apps", "silver", 3, (s) => s.platforms),
  a("first_chat", "💬", "First hello", "Start your first chat", "bronze", 1, (s) => s.conversations),
  a("messages_100", "🗣️", "Chatterbox", "Send 100 messages", "silver", 100, (s) => s.messages),
  a("pinned_1", "📌", "Keeper", "Pin a chat", "bronze", 1, (s) => s.pinned),
  a("feedback_10", "👍", "Good teacher", "Rate 10 replies", "silver", 10, (s) => s.thumbs_up + s.thumbs_down),
  a("studio_5", "🎨", "Editor", "Save 5 studio edits", "silver", 5, (s) => s.studio),
  a("facts_50", "🧠", "Know-it-all", "Teach your AI 50 facts", "silver", 50, (s) => s.facts),
  a("well_rounded", "🧭", "Well-rounded", "Have memories in 5 topics", "silver", 5, (s) => s.categories),
  a("level_5", "⭐", "Apprentice", "Reach level 5", "silver", 5, (s) => s.level),
  a("level_10", "👑", "Twin", "Reach level 10", "gold", 10, (s) => s.level),
];

export const TIER_XP: Record<Tier, number> = { bronze: 15, silver: 40, gold: 100 };

export const progressOf = (ach: Achievement, s: AllStats) => Math.min(1, Math.max(0, ach.value(s) / ach.goal));
export const earned = (s: AllStats) => ACHIEVEMENTS.filter((x) => x.value(s) >= x.goal);

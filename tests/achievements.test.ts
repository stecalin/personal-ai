import assert from "node:assert/strict";
import { test } from "node:test";
import { ACHIEVEMENTS, earned, progressOf, type AllStats } from "../src/lib/achievements";

const zero: AllStats = {
  memories: 0, facts: 0, emails: 0, words: 0, uploads: 0, style_samples: 0, style_sources: 0, conversations: 0,
  thumbs_up: 0, thumbs_down: 0, coverage: {}, people: 0, named: 0, platforms: 0, journals: 0, best_streak: 0,
  messages: 0, pinned: 0, studio: 0, categories: 0, level: 1,
};

test("keys are unique and database-safe", () => {
  const keys = ACHIEVEMENTS.map((a) => a.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const k of keys) assert.match(k, /^[a-z0-9_]{2,40}$/);
});

test("nothing is earned at the start", () => assert.deepEqual(earned(zero), []));

test("thresholds unlock exactly at the goal", () => {
  const s = { ...zero, uploads: 10, best_streak: 6, level: 5 };
  const keys = earned(s).map((a) => a.key);
  assert.ok(keys.includes("first_upload") && keys.includes("uploads_10") && keys.includes("level_5") && keys.includes("streak_3"));
  assert.ok(!keys.includes("uploads_50") && !keys.includes("streak_7"));
  assert.equal(progressOf(ACHIEVEMENTS.find((a) => a.key === "streak_7")!, s), 6 / 7);
});

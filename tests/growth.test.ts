import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, levelForXp } from "../src/lib/growth";

test("levels follow XP thresholds", () => {
  assert.equal(levelForXp(0).name, "Newborn");
  assert.equal(levelForXp(49).level, 1);
  assert.equal(levelForXp(50).level, 2);
  assert.equal(levelForXp(100).progress, 0.5);
  const top = levelForXp(LEVELS.at(-1)!.xp + 5);
  assert.equal(top.name, "Twin");
  assert.equal(top.next, null);
  assert.equal(top.progress, 1);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { ACCENTS, BACKGROUNDS, CATS, avatarLevel, isAvatar, unlocksAt } from "../src/lib/avatars";
import { LEVELS } from "../src/lib/growth";

test("every level from 2 to 10 unlocks a new cat", () => {
  for (const l of LEVELS.slice(1)) assert.ok(unlocksAt(l.level).some((u) => u.kind === "cat"), `level ${l.level}`);
});

test("starter looks are free, special ones are locked", () => {
  assert.equal(avatarLevel("🤖"), 1);
  assert.equal(avatarLevel("cat:mochi"), 1);
  assert.equal(avatarLevel("cat:crown"), 10);
  assert.equal(BACKGROUNDS.cream.level, 1);
  assert.ok(BACKGROUNDS.starry.level > 1 && ACCENTS.lilac.level > 1);
});

test("avatar validation", () => {
  assert.ok(isAvatar("cat:frog"));
  assert.ok(isAvatar("🦊"));
  assert.ok(!isAvatar("cat:shark"));
  assert.ok(!isAvatar("<script>"));
  assert.equal(Object.keys(CATS).length, 12);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { approxTokens, chunkText } from "../src/lib/ingest/chunk";

const para = (n: number) => Array.from({ length: n }, (_, i) => `Sentence number ${i} talks about something.`).join(" ");

test("empty and whitespace input gives no chunks", () => {
  assert.deepEqual(chunkText(""), []);
  assert.deepEqual(chunkText("   \n\n  "), []);
});

test("short text stays one chunk", () => {
  assert.deepEqual(chunkText("  hello there  "), ["hello there"]);
});

test("long text splits into chunks under the size limit", () => {
  const text = Array.from({ length: 30 }, () => para(10)).join("\n\n");
  const chunks = chunkText(text, { targetTokens: 200, overlapTokens: 20 });
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(approxTokens(c) <= 200, `chunk too long: ${approxTokens(c)}`);
});

test("consecutive chunks overlap", () => {
  const text = Array.from({ length: 30 }, (_, i) => `Paragraph ${i}. ${para(8)}`).join("\n\n");
  const chunks = chunkText(text, { targetTokens: 200, overlapTokens: 30 });
  for (let i = 1; i < chunks.length; i++) {
    const prevTail = chunks[i - 1].slice(-40).split(" ").slice(1).join(" ");
    assert.ok(chunks[i].includes(prevTail.slice(0, 20)), `chunk ${i} doesn't repeat the end of chunk ${i - 1}`);
  }
});

test("a single huge unbroken string is still split", () => {
  const chunks = chunkText("x".repeat(10_000), { targetTokens: 100, overlapTokens: 10 });
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(c.length <= 400);
});

test("no content is lost", () => {
  const words = Array.from({ length: 2000 }, (_, i) => `w${i}`);
  const joined = chunkText(words.join(" "), { targetTokens: 150, overlapTokens: 20 }).join(" ").split(/\s+/);
  for (const w of words) assert.ok(joined.includes(w), `missing or cut word ${w}`);
});

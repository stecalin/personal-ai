import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFile, parseJournal, parseWhatsApp } from "../src/lib/ingest/parse";
import { htmlToText, sanitizeText, stripQuotedReply } from "../src/lib/ingest/sanitize";

const buf = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;
const ctx = { filename: "f", aliases: ["steph", "steph@example.com"], useForStyle: false };

test("sanitizeText strips control and zero-width chars and collapses blank lines", () => {
  assert.equal(sanitizeText("a\u0000b\u200Bc\r\n\n\n\nd   e"), "abc\n\nd e");
  assert.equal(sanitizeText("abcdef", 3), "abc");
});

test("htmlToText drops scripts and keeps text", () => {
  const t = htmlToText("<p>Hi<br>there</p><script>alert(1)</script>");
  assert.match(t, /Hi\s+there/);
  assert.doesNotMatch(t, /alert/);
});

test("stripQuotedReply keeps only the sender's words", () => {
  assert.equal(stripQuotedReply("Sounds good!\n> old text\nOn Mon, Bob wrote:\nquoted"), "Sounds good!");
});

test("WhatsApp export is detected and parsed", () => {
  const txt = [
    "12/01/2024, 10:00 - Steph: hey",
    "12/01/2024, 10:01 - Max: hi!",
    "12/01/2024, 10:02 - Steph: want coffee?",
    "second line",
    "12/01/2024, 10:03 - Max: <Media omitted>",
  ].join("\n");
  const msgs = parseWhatsApp(txt)!;
  assert.equal(msgs.length, 3);
  assert.equal(msgs[2].text, "want coffee?\nsecond line");
  assert.equal(parseWhatsApp("just some notes\nnothing here"), null);
});

test("txt chat file yields a transcript plus own-writing unit", async () => {
  const txt = "1/1/24, 9:00 - Steph: morning\n1/1/24, 9:01 - Max: yo\n1/1/24, 9:02 - Steph: lets go hiking";
  const r = await parseFile(buf(txt), "txt", ctx);
  assert.equal(r.sourceType, "chat");
  assert.equal(r.units.length, 2);
  assert.equal(r.units[1].ownWriting, true);
  assert.equal(r.units[1].text, "morning\nlets go hiking");
});

test("plain txt becomes a document and respects useForStyle", async () => {
  const r = await parseFile(buf("My notes about the trip."), "txt", { ...ctx, useForStyle: true });
  assert.equal(r.sourceType, "document");
  assert.equal(r.units[0].ownWriting, true);
});

test("JSON and CSV chats are parsed", async () => {
  const json = await parseFile(buf(JSON.stringify({ messages: [{ from: "Steph", text: "hi" }, { from: "Max", text: "hey" }] })), "json", ctx);
  assert.equal(json.sourceType, "chat");
  assert.match(json.units[0].text, /Steph: hi\nMax: hey/);
  await assert.rejects(parseFile(buf('{"x":1}'), "json", ctx));

  const csv = await parseFile(buf("sender,message\nSteph,yo\nMax,sup"), "csv", ctx);
  assert.equal(csv.sourceType, "chat");
  assert.equal(csv.units.length, 2);
});

test("email from the user produces a style unit without the quoted reply", async () => {
  const eml = [
    "From: Steph <steph@example.com>",
    "To: Max <max@example.com>",
    "Subject: Dinner",
    "Content-Type: text/plain",
    "",
    "Dinner at 7 works for me, see you there!",
    "> are you free friday?",
  ].join("\r\n");
  const r = await parseFile(buf(eml), "eml", ctx);
  assert.equal(r.sourceType, "email");
  assert.match(r.units[0].text, /Subject: Dinner/);
  assert.equal(r.units[1].ownWriting, true);
  assert.equal(r.units[1].text, "Dinner at 7 works for me, see you there!");
});

test("journal entries are always own writing", () => {
  const r = parseJournal("Today was good.", "2026-12-01");
  assert.equal(r.units[0].ownWriting, true);
  assert.equal(r.units[0].text, "(2026-12-01) Today was good.");
});

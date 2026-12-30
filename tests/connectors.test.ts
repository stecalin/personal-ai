import { test } from "node:test";
import assert from "node:assert/strict";
import { strToU8, zipSync } from "fflate";
import { fixMetaText, parseIMessage, parseSmsXml, unzipText } from "../src/lib/ingest/connectors";
import { parseFile } from "../src/lib/ingest/parse";

const buf = (s: string | Uint8Array) => (typeof s === "string" ? new TextEncoder().encode(s) : s).slice().buffer as ArrayBuffer;
const ctx = { filename: "x", aliases: ["steph calin", "steph"], useForStyle: true };

const insta = {
  participants: [{ name: "Steph Calin" }, { name: "Max" }],
  title: "Max",
  messages: [
    { sender_name: "Max", timestamp_ms: 1704067260000, content: "caf\u00c3\u00a9 tomorrow?" },
    { sender_name: "Max", timestamp_ms: 1704067250000, content: "Liked a message" },
    { sender_name: "Steph Calin", timestamp_ms: 1704067200000, content: "hiii" },
  ],
};

test("Meta mojibake is repaired", () => {
  assert.equal(fixMetaText("caf\u00c3\u00a9"), "café");
  assert.equal(fixMetaText("plain"), "plain");
  assert.equal(fixMetaText("already café ☕"), "already café ☕");
});

test("Instagram thread: oldest first, reactions dropped, own messages found", async () => {
  const r = await parseFile(buf(JSON.stringify(insta)), "json", ctx);
  assert.equal(r.sourceType, "chat");
  const [chat, own] = r.units;
  assert.match(chat.text, /Steph Calin: hiii\n[^]*Max: café tomorrow\?/);
  assert.doesNotMatch(chat.text, /Liked a message/);
  assert.equal(chat.metadata.platform, "instagram");
  assert.equal(chat.metadata.others, "Max");
  assert.equal(own.text, "hiii");
});

test("Telegram full export with text entities", async () => {
  const tg = { chats: { list: [{ name: "Max", messages: [
    { type: "message", from: "Max", date: "2024-01-01T10:00:00", text: ["see ", { type: "link", text: "this" }] },
    { type: "service", actor: "Max", text: "" },
    { type: "message", from: "Steph", date: "2024-01-01T10:01:00", text: "nice" },
  ] }] } };
  const r = await parseFile(buf(JSON.stringify(tg)), "json", ctx);
  assert.match(r.units[0].text, /Max: see this\n[^]*Steph: nice/);
  assert.equal(r.units[0].metadata.platform, "telegram");
  assert.equal(r.units[1].text, "nice");
});

test("DiscordChatExporter JSON", async () => {
  const d = { guild: { name: "Club" }, channel: { name: "general" }, messages: [{ author: { name: "max", nickname: "Max" }, content: "gg", timestamp: "2024-01-01T00:00:00Z" }] };
  const r = await parseFile(buf(JSON.stringify(d)), "json", ctx);
  assert.match(r.units[0].text, /Max: gg/);
  assert.equal(r.units[0].metadata.thread, "Club · general");
});

test("Discord data package CSV is all the user's own writing", async () => {
  const r = await parseFile(buf("ID,Timestamp,Contents,Attachments\n1,2024-01-01 10:00:00,hello world,\n2,2024-01-02 10:00:00,second msg,"), "csv", ctx);
  assert.equal(r.units.length, 2);
  assert.equal(r.units[1].ownWriting, true);
  assert.equal(r.units[1].text, "hello world\nsecond msg");
});

test("iMessage export text", () => {
  const txt = "Jan 05, 2024  9:40:17 PM\nMax\nHello there\nhow are you\n\nJan 05, 2024  9:41:00 PM (Read by you after 1 minute)\nMe\nGood!\n";
  const m = parseIMessage(txt)!;
  assert.equal(m.length, 2);
  assert.equal(m[0].text, "Hello there\nhow are you");
  assert.equal(m[1].mine, true);
});

test("Android SMS backup groups threads and marks sent messages", () => {
  const xml = `<?xml version='1.0'?><smses count="3">
    <sms address="+1555" date="1704067200000" type="1" body="Dinner at 7?" contact_name="Mom" />
    <sms address="+1555" date="1704067300000" type="2" body="Yes &amp; I&apos;ll bring cake &#128512;" contact_name="Mom" />
    <sms address="+1777" date="1704067400000" type="1" body="Your code is 1234" contact_name="(Unknown)" />
  </smses>`;
  const threads = parseSmsXml(xml);
  assert.equal(threads.length, 2);
  const mom = threads.find((t) => t.title === "Mom")!;
  assert.equal(mom.msgs[1].mine, true);
  assert.equal(mom.msgs[1].text, "Yes & I'll bring cake 😀");
  assert.equal(threads[1].title, "+1777");
});

test("zip archive with Instagram, Discord package and WhatsApp chats", async () => {
  const zip = zipSync({
    "your_instagram_activity/messages/inbox/max_123/message_1.json": strToU8(JSON.stringify(insta)),
    "your_instagram_activity/messages/inbox/max_123/photos/a.jpg": new Uint8Array([1, 2, 3]),
    "messages/c42/channel.json": strToU8(JSON.stringify({ name: "general", guild: { name: "Club" } })),
    "messages/c42/messages.json": strToU8(JSON.stringify([{ ID: 1, Timestamp: "2024-01-01", Contents: "my discord msg" }])),
    "_chat.txt": strToU8("1/1/24, 9:00 - Steph: morning\n1/1/24, 9:01 - Max: yo\n1/1/24, 9:02 - Steph: hike?"),
    "__MACOSX/._chat.txt": strToU8("junk"),
  });
  const r = await parseFile(buf(zip), "zip", ctx);
  const platforms = r.units.filter((u) => !u.ownWriting).map((u) => u.metadata.platform).sort();
  assert.deepEqual(platforms, ["discord", "instagram", "whatsapp"]);
  assert.equal(r.units.find((u) => u.metadata.platform === "discord")!.metadata.thread, "Club · general");
});

test("zip with no chats gives a helpful error, and zip bombs are refused", async () => {
  await assert.rejects(parseFile(buf(zipSync({ "a.txt": strToU8("just notes") })), "zip", ctx), /No chats found/);
  const big = zipSync({ "big.txt": new Uint8Array(160 * 1024 * 1024) }, { level: 9 });
  assert.throws(() => unzipText(buf(big)), /too large/);
});

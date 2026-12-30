import { test } from "node:test";
import assert from "node:assert/strict";
import { PeopleCollector } from "../src/lib/ingest/people";
import { parseFile } from "../src/lib/ingest/parse";

const me = (n: string) => ["steph", "steph@example.com"].some((a) => n.toLowerCase().includes(a));

test("collects chat partners with counts and dates, skipping me and junk", async () => {
  const people = new PeopleCollector(me);
  const txt = "1/1/24, 9:00 - Steph: hi\n1/1/24, 9:01 - Max Smith: yo\n1/2/24, 9:02 - Max Smith: hike?\n1/3/24, 9:03 - +1 555 123: spam";
  await parseFile(new TextEncoder().encode(txt).buffer as ArrayBuffer, "txt", { filename: "c.txt", aliases: ["steph"], useForStyle: false, people });
  const list = people.list();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, "Max Smith");
  assert.equal(list[0].mentions, 2);
  assert.equal(list[0].platform, "whatsapp");
  assert.ok(list[0].first_seen! < list[0].last_seen!);
});

test("email contacts: sender when received, recipients when sent", async () => {
  const people = new PeopleCollector(me);
  const eml = "From: Steph <steph@example.com>\r\nTo: Ana Lopez <ana@x.com>, Bo <bo@x.com>\r\nSubject: hi\r\n\r\nhello there friends";
  await parseFile(new TextEncoder().encode(eml).buffer as ArrayBuffer, "eml", { filename: "e.eml", aliases: ["steph@example.com"], useForStyle: false, people });
  assert.deepEqual(people.list().map((p) => p.name).sort(), ["Ana Lopez", "Bo"]);
});

test("scan counts known names, aliases and unique first names in journals", () => {
  const people = new PeopleCollector(me);
  people.scan([{ text: "Went hiking with Max today. Maxine called. Grandma made soup, and max laughed." }], [
    { name: "Max Smith", aliases: [] },
    { name: "Rosa", aliases: ["Grandma"] },
  ]);
  const byName = Object.fromEntries(people.list().map((p) => [p.name, p.mentions]));
  assert.equal(byName["Max Smith"], 2); // "Max" and "max", not "Maxine"
  assert.equal(byName["Rosa"], 1);
});

test("ambiguous first names aren't guessed", () => {
  const people = new PeopleCollector(me);
  people.scan([{ text: "Sam said hi" }], [{ name: "Sam Lee", aliases: [] }, { name: "Sam Ortiz", aliases: [] }]);
  assert.equal(people.list().length, 0);
});

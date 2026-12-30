import PostalMime from "postal-mime";
import Papa from "papaparse";
import { htmlToText, sanitizeText, stripQuotedReply } from "./sanitize";
import { MAX_EMAILS_PER_MBOX, MAX_TEXT_CHARS, type AllowedExt } from "./limits";
import {
  isDiscordExporter, isDiscordPackageRows, isMetaThread, isTelegram, parseDiscordExporter, parseDiscordPackage,
  parseIMessage, parseMetaThread, parseSmsXml, parseTelegram, unzipText, type Msg, type Thread,
} from "./connectors";
import type { PeopleCollector } from "./people";

/** A logical piece of content (a document, an email, a chat) before chunking. */
export interface Unit {
  text: string;
  /** Own writing by the user (used for the style profile when the upload allows it). */
  ownWriting: boolean;
  metadata: Record<string, string | number | boolean | undefined>;
}

export interface ParseContext {
  filename: string;
  /** Lowercased names/emails that identify the user. */
  aliases: string[];
  /** Whether the user said this upload is their own writing. */
  useForStyle: boolean;
  /** Optional: collects chat partners and email contacts for People cards. */
  people?: PeopleCollector;
}

export interface ParseResult {
  units: Unit[];
  sourceType: "document" | "email" | "chat" | "journal";
}

const isMe = (who: string | undefined, aliases: string[]) => {
  if (!who) return false;
  const w = who.toLowerCase().trim();
  return aliases.some((a) => a && (w === a || w.includes(a)));
};

// ---- documents ---------------------------------------------------------------
async function pdfToText(buf: ArrayBuffer) {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n\n") : text;
}

async function docxToText(buf: ArrayBuffer) {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ buffer: Buffer.from(buf) });
  return value;
}

// ---- email -------------------------------------------------------------------
async function parseEmail(raw: string, ctx: ParseContext): Promise<Unit[]> {
  const email = await PostalMime.parse(raw);
  const from = email.from?.address ?? email.from?.name ?? "";
  const to = (email.to ?? []).map((t) => t.address || t.name).filter(Boolean).join(", ");
  const body = sanitizeText(email.text ?? htmlToText(email.html ?? ""));
  if (!body) return [];
  const sentByMe = isMe(from, ctx.aliases) || isMe(email.from?.name, ctx.aliases);
  const when = email.date ?? undefined;
  if (sentByMe) for (const t of email.to ?? []) ctx.people?.add(t.name || t.address, when, "email");
  else ctx.people?.add(email.from?.name || from, when, "email");
  const meta = { type: "email", from, to, subject: email.subject ?? "", date: email.date ?? undefined, sent_by_me: sentByMe };
  const header = `Email from ${email.from?.name ? `${email.from.name} <${from}>` : from} to ${to}\nSubject: ${email.subject ?? "(none)"}${email.date ? `\nDate: ${email.date}` : ""}`;
  const units: Unit[] = [{ text: `${header}\n\n${body}`, ownWriting: false, metadata: meta }];
  if (sentByMe) {
    const own = stripQuotedReply(body);
    if (own.length > 20) units.push({ text: own, ownWriting: true, metadata: { ...meta, style_only: true } });
  }
  return units;
}

function splitMbox(raw: string): string[] {
  return raw.split(/^From .*$/m).map((m) => m.trim()).filter((m) => m.length > 0).slice(0, MAX_EMAILS_PER_MBOX);
}

// ---- chats -------------------------------------------------------------------

const WA_LINE = /^\[?(\d{1,4}[/.-]\d{1,2}[/.-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap]\.?\s?[Mm]\.?)?)\]?\s*(?:-\s*)?([^:]{1,60}?):\s(.*)$/;

export function parseWhatsApp(text: string): Msg[] | null {
  const lines = text.split("\n");
  const head = lines.slice(0, 60);
  if (head.filter((l) => WA_LINE.test(l)).length < 3) return null;
  const msgs: Msg[] = [];
  for (const line of lines) {
    const m = line.match(WA_LINE);
    if (m) msgs.push({ date: `${m[1]} ${m[2]}`, sender: m[3].trim(), text: m[4] });
    else if (msgs.length && line.trim()) msgs[msgs.length - 1].text += `\n${line}`;
  }
  return msgs.filter((m) => !/^<Media omitted>$|^This message was deleted$/i.test(m.text.trim()));
}

const pick = (o: Record<string, unknown>, keys: string[]) => {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) return v;
    if (typeof v === "number") return String(v);
    if (Array.isArray(v)) {
      const s = v.map((x) => (typeof x === "string" ? x : (x as { text?: string })?.text ?? "")).join("");
      if (s.trim()) return s;
    }
    if (v && typeof v === "object" && "name" in v && typeof (v as { name: unknown }).name === "string") return (v as { name: string }).name;
  }
  return undefined;
};
const SENDER = ["sender", "from", "author", "name", "user", "sender_name"];
const TEXT = ["text", "message", "content", "body", "msg"];
const DATE = ["date", "timestamp", "time", "datetime", "created_at", "sent_at", "timestamp_ms"];

function rowsToMsgs(rows: Record<string, unknown>[]): Msg[] {
  return rows
    .map((r) => ({ sender: pick(r, SENDER) ?? "Unknown", text: pick(r, TEXT) ?? "", date: pick(r, DATE) }))
    .filter((m) => m.text.trim());
}

function chatToUnits(msgs: Msg[], ctx: ParseContext, extra: { platform?: string; thread?: string } = {}): Unit[] {
  if (!msgs.length) return [];
  const own = (m: Msg) => m.mine || isMe(m.sender, ctx.aliases);
  for (const m of msgs) if (!own(m)) ctx.people?.add(m.sender, m.date, extra.platform ?? "chat");
  const participants = [...new Set(msgs.map((m) => m.sender))].slice(0, 10).join(", ");
  const others = [...new Set(msgs.filter((m) => !own(m)).map((m) => m.sender))].slice(0, 20).join(", ");
  const transcript = sanitizeText(msgs.map((m) => `${m.date ? `[${m.date}] ` : ""}${m.sender}: ${m.text}`).join("\n"), MAX_TEXT_CHARS);
  const base = { type: "chat", platform: extra.platform, thread: extra.thread };
  const units: Unit[] = [{ text: transcript, ownWriting: false, metadata: { ...base, participants, others, first_date: msgs[0].date, last_date: msgs.at(-1)?.date } }];
  const mine = msgs.filter(own).map((m) => m.text.trim()).filter((t) => t.length > 1);
  if (mine.length) units.push({ text: sanitizeText(mine.join("\n"), MAX_TEXT_CHARS), ownWriting: true, metadata: { ...base, own_messages: mine.length, style_only: true } });
  return units;
}

const threadsToUnits = (threads: Thread[], ctx: ParseContext) =>
  threads.flatMap((t) => chatToUnits(t.msgs, ctx, { platform: t.platform, thread: t.title }));

/** Recognizes the JSON shape of each supported app export. */
function jsonThreads(data: unknown, name = ""): Thread[] | null {
  if (isMetaThread(data)) return [parseMetaThread(data, /facebook|messenger/i.test(name) ? "messenger" : "instagram")];
  if (isDiscordExporter(data)) return [parseDiscordExporter(data as Parameters<typeof parseDiscordExporter>[0])];
  if (isTelegram(data)) return parseTelegram(data);
  if (isDiscordPackageRows(data)) return [parseDiscordPackage(data as Record<string, unknown>[])];
  const rows = Array.isArray(data) ? data : (data as { messages?: unknown[] })?.messages;
  if (!Array.isArray(rows)) return null;
  return [{ platform: "chat", msgs: rowsToMsgs(rows as Record<string, unknown>[]) }];
}

/** Picks every chat out of an export archive (Instagram, Messenger, Telegram, Discord, WhatsApp, iMessage, SMS). */
function zipThreads(buf: ArrayBuffer): Thread[] {
  const entries = unzipText(buf);
  const byName = new Map(entries.map((e) => [e.name, e.text]));
  const threads: Thread[] = [];
  for (const { name, text } of entries) {
    const base = name.split("/").pop() ?? name;
    try {
      if (/\.json$/i.test(base)) {
        if (base === "channel.json" || base === "index.json" || /^(guild|user|account)/i.test(base)) continue;
        const data = JSON.parse(text) as unknown;
        // Discord package: messages/c123/messages.json with a channel.json next to it.
        if (/messages\/c?\d+\/messages\.json$/i.test(name) && isDiscordPackageRows(data)) {
          threads.push(parseDiscordPackage(data as Record<string, unknown>[], channelTitle(byName, name)));
          continue;
        }
        const t = jsonThreads(data, name);
        if (t && (isMetaThread(data) || isTelegram(data) || isDiscordExporter(data))) threads.push(...t);
      } else if (/\.csv$/i.test(base) && /messages\/c?\d+\/messages\.csv$/i.test(name)) {
        const { data } = Papa.parse<Record<string, unknown>>(text, { header: true, skipEmptyLines: true });
        threads.push(parseDiscordPackage(data, channelTitle(byName, name)));
      } else if (/\.txt$/i.test(base)) {
        const clean = sanitizeText(text, MAX_TEXT_CHARS);
        const wa = parseWhatsApp(clean);
        if (wa) { threads.push({ platform: "whatsapp", title: base.replace(/^WhatsApp Chat with |\.txt$|^_chat\.txt$/g, "") || undefined, msgs: wa }); continue; }
        const im = parseIMessage(clean);
        if (im) threads.push({ platform: "imessage", title: base.replace(/\.txt$/, ""), msgs: im });
      } else if (/\.xml$/i.test(base)) {
        threads.push(...parseSmsXml(text));
      }
    } catch { /* skip unreadable entries */ }
  }
  return threads.filter((t) => t.msgs.length);
}

function channelTitle(files: Map<string, string>, messagesPath: string) {
  const raw = files.get(messagesPath.replace(/messages\.(json|csv)$/i, "channel.json"));
  if (!raw) return undefined;
  try {
    const c = JSON.parse(raw) as { name?: string; guild?: { name?: string }; recipients?: string[] };
    return [c.guild?.name, c.name].filter(Boolean).join(" · ") || (c.recipients ? "Direct messages" : undefined);
  } catch { return undefined; }
}

// ---- dispatcher --------------------------------------------------------------
export async function parseFile(buf: ArrayBuffer, ext: AllowedExt, ctx: ParseContext): Promise<ParseResult> {
  const asText = () => new TextDecoder("utf-8", { fatal: false }).decode(buf);
  const doc = (text: string): ParseResult => {
    const clean = sanitizeText(text, MAX_TEXT_CHARS);
    return { sourceType: "document", units: clean ? [{ text: clean, ownWriting: ctx.useForStyle, metadata: { type: "document" } }] : [] };
  };

  switch (ext) {
    case "pdf":
      return doc(await pdfToText(buf));
    case "docx":
      return doc(await docxToText(buf));
    case "eml":
      return { sourceType: "email", units: await parseEmail(asText(), ctx) };
    case "mbox": {
      const units: Unit[] = [];
      for (const raw of splitMbox(asText())) {
        try { units.push(...(await parseEmail(raw, ctx))); } catch { /* skip malformed message */ }
      }
      return { sourceType: "email", units };
    }
    case "json": {
      const threads = jsonThreads(JSON.parse(asText()) as unknown, ctx.filename);
      if (!threads) throw new Error("JSON must be an app export (Instagram, Messenger, Telegram, Discord) or an array of messages");
      return { sourceType: "chat", units: threadsToUnits(threads, ctx) };
    }
    case "xml":
      return { sourceType: "chat", units: threadsToUnits(parseSmsXml(asText()), ctx) };
    case "zip": {
      const threads = zipThreads(buf);
      if (!threads.length) throw new Error("No chats found in this archive. Supported: Instagram, Messenger, Telegram, Discord, WhatsApp, iMessage and SMS exports.");
      return { sourceType: "chat", units: threadsToUnits(threads, ctx) };
    }
    case "csv": {
      const { data } = Papa.parse<Record<string, unknown>>(asText(), { header: true, skipEmptyLines: true });
      if (isDiscordPackageRows(data)) return { sourceType: "chat", units: threadsToUnits([parseDiscordPackage(data)], ctx) };
      const msgs = rowsToMsgs(data);
      if (msgs.length) return { sourceType: "chat", units: chatToUnits(msgs, ctx) };
      return doc(asText());
    }
    case "txt": {
      const text = sanitizeText(asText(), MAX_TEXT_CHARS);
      const wa = parseWhatsApp(text);
      if (wa) return { sourceType: "chat", units: chatToUnits(wa, ctx, { platform: "whatsapp" }) };
      const im = parseIMessage(text);
      if (im) return { sourceType: "chat", units: chatToUnits(im, ctx, { platform: "imessage" }) };
      return doc(text);
    }
    case "md":
      return doc(asText());
  }
}

/** Journal entries are typed by the user: always their own words. */
export function parseJournal(text: string, date?: string | null): ParseResult {
  const clean = sanitizeText(text, 20_000);
  return { sourceType: "journal", units: [{ text: date ? `(${date}) ${clean}` : clean, ownWriting: true, metadata: { type: "journal", date: date ?? undefined } }] };
}

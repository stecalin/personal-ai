/**
 * Parsers for app data exports (all local and free: no API calls).
 * Each returns chat threads; parse.ts turns threads into units.
 */
import { unzipSync } from "fflate";

export interface Msg { sender: string; text: string; date?: string; /** Known to be sent by the user (e.g. "Me", sent SMS). */ mine?: boolean }
export interface Thread { platform: string; title?: string; msgs: Msg[] }

const iso = (v: unknown) => {
  const d = typeof v === "number" ? new Date(v < 1e12 ? v * 1000 : v) : new Date(String(v));
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
};

// ---- Instagram / Facebook Messenger ------------------------------------------
/** Meta exports encode UTF-8 bytes as latin-1 code points ("Ã©" for "é"). */
export function fixMetaText(s: string): string {
  if (!/[\u0080-\u00ff]/.test(s) || /[^\u0000-\u00ff]/.test(s)) return s;
  try {
    const out = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
    return out;
  } catch { return s; }
}

interface MetaThread { participants?: { name: string }[]; messages: { sender_name?: string; timestamp_ms?: number; content?: string }[]; title?: string }
export const isMetaThread = (d: unknown): d is MetaThread =>
  !!d && typeof d === "object" && Array.isArray((d as MetaThread).messages) && Array.isArray((d as MetaThread).participants)
  && (d as MetaThread).messages.some((m) => "sender_name" in m);

export function parseMetaThread(d: MetaThread, platform = "instagram"): Thread {
  const msgs = d.messages
    .filter((m) => typeof m.content === "string" && m.content.trim())
    .map((m) => ({ sender: fixMetaText(m.sender_name ?? "Unknown"), text: fixMetaText(m.content!), date: iso(m.timestamp_ms) }))
    .filter((m) => !/^(Liked a message|Reacted .+ to your message|.+ sent an attachment\.|You sent an attachment\.)$/.test(m.text))
    .reverse(); // exports are newest first
  return { platform, title: d.title ? fixMetaText(d.title) : undefined, msgs };
}

// ---- Telegram ----------------------------------------------------------------
type TgText = string | (string | { text?: string })[];
interface TgChat { name?: string; messages: { type?: string; from?: string; text?: TgText; date?: string }[] }
const tgText = (t: TgText | undefined) => (Array.isArray(t) ? t.map((x) => (typeof x === "string" ? x : x?.text ?? "")).join("") : t ?? "");

export const isTelegram = (d: unknown) => {
  const o = d as { messages?: unknown[]; chats?: { list?: unknown[] } };
  return !!o && typeof o === "object" && (Array.isArray(o.chats?.list) || (Array.isArray(o.messages) && "type" in (o as object) && "id" in (o as object)));
};

export function parseTelegram(d: unknown): Thread[] {
  const o = d as TgChat & { chats?: { list?: TgChat[] } };
  const chats = o.chats?.list ?? [o];
  return chats.map((c) => ({
    platform: "telegram",
    title: c.name,
    msgs: (c.messages ?? []).filter((m) => m.type !== "service" && m.from).map((m) => ({ sender: m.from!, text: tgText(m.text), date: iso(m.date) })).filter((m) => m.text.trim()),
  }));
}

// ---- Discord -------------------------------------------------------------------
interface DceExport { channel?: { name?: string }; guild?: { name?: string }; messages: { author?: { name?: string; nickname?: string }; content?: string; timestamp?: string }[] }
/** DiscordChatExporter JSON. */
export const isDiscordExporter = (d: unknown) =>
  !!d && typeof d === "object" && Array.isArray((d as DceExport).messages) && !!(d as DceExport).channel && (d as DceExport).messages.some((m) => m && "author" in m);

export function parseDiscordExporter(d: DceExport): Thread {
  return {
    platform: "discord",
    title: [d.guild?.name, d.channel?.name].filter(Boolean).join(" · ") || undefined,
    msgs: d.messages.filter((m) => m.content?.trim()).map((m) => ({ sender: m.author?.nickname || m.author?.name || "Unknown", text: m.content!, date: iso(m.timestamp) })),
  };
}

/** Discord's own data package: messages/c<id>/messages.json or .csv, all written by the user. */
export function parseDiscordPackage(rows: Record<string, unknown>[], title?: string): Thread {
  return {
    platform: "discord",
    title,
    msgs: rows.map((r) => ({ sender: "Me", mine: true, text: String(r.Contents ?? r.contents ?? ""), date: iso(r.Timestamp ?? r.timestamp) })).filter((m) => m.text.trim()),
  };
}
export const isDiscordPackageRows = (rows: unknown) =>
  Array.isArray(rows) && rows.length > 0 && typeof rows[0] === "object" && rows[0] !== null && ("Contents" in rows[0] || "contents" in rows[0]) && !("author" in rows[0]);

// ---- iMessage (imessage-exporter .txt) -----------------------------------------
const IM_TIME = /^([A-Z][a-z]{2} \d{1,2}, \d{4}\s+\d{1,2}:\d{2}:\d{2}\s?[AP]M)/;

export function parseIMessage(text: string): Msg[] | null {
  const lines = text.split("\n");
  if (lines.slice(0, 80).filter((l) => IM_TIME.test(l)).length < 2) return null;
  const msgs: Msg[] = [];
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].match(IM_TIME);
    if (!t || i + 1 >= lines.length) continue;
    const sender = lines[i + 1].trim();
    const body: string[] = [];
    let j = i + 2;
    for (; j < lines.length && lines[j].trim() !== "" && !IM_TIME.test(lines[j]); j++) body.push(lines[j]);
    i = j - 1;
    const content = body.join("\n").trim();
    if (!sender || !content) continue;
    msgs.push({ sender: sender === "Me" ? "Me" : sender, mine: sender === "Me", text: content, date: iso(t[1].replace(/\s+/, " ")) ?? t[1] });
  }
  return msgs.length ? msgs : null;
}

// ---- Android SMS (SMS Backup & Restore .xml) ---------------------------------
const decodeXml = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

export function parseSmsXml(xml: string): Thread[] {
  const threads = new Map<string, Thread>();
  for (const [, attrs] of xml.matchAll(/<sms\b([^>]*?)\/?>/g)) {
    const a: Record<string, string> = {};
    for (const [, k, v] of attrs.matchAll(/(\w+)="([^"]*)"/g)) a[k] = decodeXml(v);
    if (!a.body?.trim()) continue;
    const contact = a.contact_name && a.contact_name !== "(Unknown)" ? a.contact_name : a.address || "Unknown";
    const t = threads.get(contact) ?? { platform: "sms", title: contact, msgs: [] };
    const mine = a.type === "2";
    t.msgs.push({ sender: mine ? "Me" : contact, mine, text: a.body, date: iso(Number(a.date)) });
    threads.set(contact, t);
  }
  for (const t of threads.values()) t.msgs.sort((x, y) => (x.date ?? "").localeCompare(y.date ?? ""));
  return [...threads.values()];
}

// ---- ZIP archives --------------------------------------------------------------
export const MAX_ZIP_ENTRIES = 3000;
export const MAX_ZIP_UNCOMPRESSED = 150 * 1024 * 1024;
const TEXT_ENTRY = /\.(json|txt|csv|xml)$/i;

/** Unzips only text entries, refusing zip bombs. */
export function unzipText(buf: ArrayBuffer): { name: string; text: string }[] {
  let total = 0, count = 0;
  const files = unzipSync(new Uint8Array(buf), {
    filter: (f) => {
      if (!TEXT_ENTRY.test(f.name) || f.name.includes("__MACOSX")) return false;
      count++; total += f.originalSize;
      if (count > MAX_ZIP_ENTRIES || total > MAX_ZIP_UNCOMPRESSED) throw new Error("This archive is too large to import. Export a smaller date range or fewer chats.");
      return true;
    },
  });
  const dec = new TextDecoder("utf-8", { fatal: false });
  return Object.entries(files).map(([name, bytes]) => ({ name, text: dec.decode(bytes) }));
}

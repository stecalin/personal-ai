/** Collects the people found in one upload (chat partners, email contacts, names mentioned in journals). Free: no API calls. */
export interface PersonHit { name: string; mentions: number; first_seen?: string; last_seen?: string; platform?: string }
export interface KnownPerson { name: string; aliases: string[] }

const JUNK = /^(me|you|unknown|meta ai|system|deleted user|instagram user|facebook user|group|everyone|\+?[\d\s().-]+)$/i;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toIso = (d?: string) => {
  if (!d) return undefined;
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? undefined : t.toISOString();
};

export class PeopleCollector {
  private map = new Map<string, PersonHit>();
  constructor(private isMe: (name: string) => boolean, private fallbackDate?: string) {}

  add(rawName: string | undefined, date?: string, platform?: string, count = 1) {
    const name = rawName?.replace(/\s+/g, " ").replace(/^["'<]+|["'>]+$/g, "").trim();
    if (!name || name.length < 2 || name.length > 80 || JUNK.test(name) || name.includes("@") && name.split("@")[0].length < 2) return;
    if (this.isMe(name)) return;
    const key = name.toLowerCase();
    const when = toIso(date) ?? this.fallbackDate;
    const p = this.map.get(key) ?? { name, mentions: 0, platform };
    p.mentions += count;
    if (when) {
      if (!p.first_seen || when < p.first_seen) p.first_seen = when;
      if (!p.last_seen || when > p.last_seen) p.last_seen = when;
    }
    this.map.set(key, p);
  }

  /** Counts mentions of already-known people in free text (journals, documents). */
  scan(text: string, known: KnownPerson[], date?: string) {
    const all = [...known, ...[...this.map.values()].map((p) => ({ name: p.name, aliases: [] }))];
    // First names count too, when only one known person has that first name.
    const firsts = new Map<string, number>();
    for (const k of all) { const f = k.name.split(" ")[0].toLowerCase(); firsts.set(f, (firsts.get(f) ?? 0) + 1); }
    const seen = new Set<string>();
    for (const k of all) {
      if (seen.has(k.name.toLowerCase())) continue;
      seen.add(k.name.toLowerCase());
      const first = k.name.split(" ")[0];
      const terms = [k.name, ...k.aliases, ...(first !== k.name && first.length >= 3 && firsts.get(first.toLowerCase()) === 1 ? [first] : [])]
        .filter((t) => t.length >= 3 && !t.includes("@"));
      if (!terms.length) continue;
      const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${terms.map(esc).join("|")})(?![\\p{L}\\p{N}])`, "giu");
      const n = text.match(re)?.length ?? 0;
      if (n) this.add(k.name, date, undefined, n);
    }
  }

  list(limit = 500): PersonHit[] {
    return [...this.map.values()].sort((a, b) => b.mentions - a.mentions).slice(0, limit);
  }
}

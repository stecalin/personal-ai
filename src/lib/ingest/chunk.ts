export interface ChunkOptions {
  targetTokens?: number;
  overlapTokens?: number;
}

const CHARS_PER_TOKEN = 4;
export const approxTokens = (s: string) => Math.ceil(s.length / CHARS_PER_TOKEN);

function splitLong(piece: string, max: number): string[] {
  if (piece.length <= max) return [piece];
  const sentences = piece.match(/[^.!?\n]+[.!?]*\s*/g) ?? [piece];
  const out: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if (s.length > max) {
      if (cur) { out.push(cur); cur = ""; }
      let rest = s;
      while (rest.length > max) {
        // Break at the last space in the window so words aren't cut in half.
        const sp = rest.lastIndexOf(" ", max);
        const cut = sp > max / 2 ? sp + 1 : max;
        out.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      cur = rest;
      continue;
    }
    if ((cur + s).length > max) { out.push(cur); cur = ""; }
    cur += s;
  }
  if (cur) out.push(cur);
  return out;
}

function tail(s: string, chars: number): string {
  if (chars <= 0 || s.length <= chars) return chars <= 0 ? "" : s;
  const t = s.slice(-chars);
  const sp = t.indexOf(" ");
  return sp > 0 && sp < t.length / 2 ? t.slice(sp + 1) : t;
}

/**
 * Splits text into ~targetTokens chunks on paragraph/sentence boundaries,
 * repeating ~overlapTokens of the previous chunk at the start of the next.
 */
export function chunkText(text: string, { targetTokens = 600, overlapTokens = 80 }: ChunkOptions = {}): string[] {
  const max = targetTokens * CHARS_PER_TOKEN;
  const overlap = Math.min(overlapTokens * CHARS_PER_TOKEN, Math.floor(max / 2));
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= max) return [clean];

  const pieces = clean.split(/\n{2,}/).flatMap((p) => splitLong(p.trim(), max - overlap - 2)).filter(Boolean);
  const chunks: string[] = [];
  let cur = "";
  for (const p of pieces) {
    const candidate = cur ? `${cur}\n\n${p}` : p;
    if (candidate.length > max && cur) {
      chunks.push(cur.trim());
      const carry = tail(cur, overlap);
      cur = carry ? `${carry}\n\n${p}` : p;
    } else {
      cur = candidate;
    }
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

/** Heuristic writing-style analysis. Pure and free: no AI needed. */

export interface StyleStats {
  samples: number;
  words: number;
  avgSentenceWords: number;
  avgMessageWords: number;
  greetings: { text: string; count: number }[];
  signOffs: { text: string; count: number }[];
  emojiPer100Words: number;
  topEmojis: string[];
  exclaimPer100Words: number;
  doubleExclaim: boolean;
  ellipsis: boolean;
  interrobang: boolean;
  lowercaseStartRate: number;
  contractionRate: number;
  laughs: string[];
  commonPhrases: string[];
}

const STOP = new Set("a an the and or but if to of in on at for with is it this that i you we they he she me my your our be was are am do did have has had not no so just as by from up out about what when how all can will would could should there here then than them his her its were been being get got im".split(" "));
const GREET = /^(hi|hey|hello|hiya|yo|dear|good (morning|afternoon|evening)|morning|sup|heyy+)\b[^\n]{0,25}/i;
const SIGNOFF = /^(best|thanks|thank you|cheers|regards|kind regards|best regards|warmly|love|xo+|talk soon|see you|take care|sincerely|thx|ty)\b[^\n]{0,20}$/i;
const EMOJI = /\p{Extended_Pictographic}/gu;
const LAUGHS = /\b(lol+|lmao+|haha+h?|hehe+|rofl|lmfao)\b/gi;

const tally = (items: string[]) => {
  const m = new Map<string, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const clean = (s: string) => s.trim().replace(/[\s,!.]+$/, "");

export function analyzeStyle(samples: string[]): StyleStats {
  const texts = samples.map((s) => s.trim()).filter(Boolean);
  const all = texts.join("\n");
  const wordsArr = all.match(/[\p{L}']+/gu) ?? [];
  const words = Math.max(1, wordsArr.length);
  // Body lines only: skip greetings, sign-offs and bare names so they don't count as sentences.
  const bodyLines = texts.flatMap((t) => t.split("\n").map((l) => l.trim()))
    .filter((l) => l && !GREET.test(l) && !SIGNOFF.test(l) && !/^[\p{L}'-]+[,.!]?$/u.test(l));
  const sentences = bodyLines.flatMap((l) => l.split(/(?<=[.!?…])\s+/)).map((x) => x.trim()).filter((x) => /[\p{L}]/u.test(x));
  const sentenceWords = sentences.reduce((n, x) => n + (x.match(/[\p{L}']+/gu)?.length ?? 0), 0);
  const per100 = (n: number) => Math.round((n / words) * 1000) / 10;

  const greetings: string[] = [];
  const signOffs: string[] = [];
  for (const t of texts) {
    const lines = t.split("\n").map((l) => l.trim()).filter(Boolean);
    const g = lines[0]?.match(GREET);
    if (g) greetings.push(g[1].toLowerCase());
    for (const l of lines.slice(-3)) if (SIGNOFF.test(l)) signOffs.push(clean(l));
  }

  const emojis = all.match(EMOJI) ?? [];
  const lowerStarts = sentences.filter((s) => /^[a-z]/.test(s)).length;
  const contractions = wordsArr.filter((w) => /\w'\w/.test(w)).length;

  const grams: string[] = [];
  for (const line of bodyLines) {
    const w = (line.toLowerCase().match(/[\p{L}']+/gu) ?? []);
    for (let i = 0; i < w.length - 1; i++) {
      const bi = [w[i], w[i + 1]];
      if (bi.every((x) => STOP.has(x))) continue;
      grams.push(bi.join(" "));
      if (i < w.length - 2 && !STOP.has(w[i + 2])) grams.push([...bi, w[i + 2]].join(" "));
    }
  }

  return {
    samples: texts.length,
    words: wordsArr.length,
    avgSentenceWords: Math.round((sentenceWords / Math.max(1, sentences.length)) * 10) / 10,
    avgMessageWords: Math.round(wordsArr.length / Math.max(1, texts.length)),
    greetings: tally(greetings).slice(0, 3).map(([text, count]) => ({ text, count })),
    signOffs: tally(signOffs).slice(0, 3).map(([text, count]) => ({ text, count })),
    emojiPer100Words: per100(emojis.length),
    topEmojis: tally(emojis).slice(0, 5).map(([e]) => e),
    exclaimPer100Words: per100((all.match(/!/g) ?? []).length),
    doubleExclaim: (all.match(/!!+/g) ?? []).length >= 2,
    ellipsis: (all.match(/\.\.\.|…/g) ?? []).length >= 2,
    interrobang: (all.match(/\?!|!\?/g) ?? []).length >= 2,
    lowercaseStartRate: Math.round((lowerStarts / Math.max(1, sentences.length)) * 100) / 100,
    contractionRate: Math.round((contractions / words) * 1000) / 1000,
    laughs: tally((all.match(LAUGHS) ?? []).map((l) => l.toLowerCase())).slice(0, 2).map(([l]) => l),
    commonPhrases: tally(grams).filter(([, c]) => c >= 3).slice(0, 6).map(([g]) => g),
  };
}

/** Plain-language description, e.g. "You write short sentences, sign off with "Best," and use "!!" a lot." */
export function describeStyle(s: StyleStats): string[] {
  if (s.samples === 0) return [];
  const out: string[] = [];
  const len = s.avgSentenceWords < 9 ? "short, punchy" : s.avgSentenceWords < 17 ? "medium-length" : "long, flowing";
  out.push(`You write ${len} sentences (about ${s.avgSentenceWords} words each).`);
  if (s.greetings[0]) out.push(`You usually open with "${s.greetings[0].text}".`);
  if (s.signOffs[0]) out.push(`You sign off with "${s.signOffs[0].text},".`);
  if (s.doubleExclaim) out.push(`You use "!!" a lot.`);
  else if (s.exclaimPer100Words >= 2) out.push("You use plenty of exclamation marks.");
  else if (s.exclaimPer100Words < 0.3) out.push("You rarely use exclamation marks.");
  if (s.ellipsis) out.push(`You trail off with "..." sometimes.`);
  if (s.emojiPer100Words >= 1) out.push(`You use emoji often${s.topEmojis.length ? `, especially ${s.topEmojis.slice(0, 3).join(" ")}` : ""}.`);
  else if (s.emojiPer100Words === 0 && s.words > 200) out.push("You don't use emoji.");
  if (s.lowercaseStartRate >= 0.4) out.push("You often skip capital letters.");
  if (s.contractionRate >= 0.04) out.push("You write casually, with lots of contractions.");
  else if (s.contractionRate < 0.01 && s.words > 200) out.push("You write formally and avoid contractions.");
  if (s.laughs.length) out.push(`You laugh with "${s.laughs[0]}".`);
  if (s.commonPhrases.length) out.push(`Phrases you repeat: ${s.commonPhrases.slice(0, 3).map((p) => `"${p}"`).join(", ")}.`);
  return out;
}

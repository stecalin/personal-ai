/** Escapes LIKE wildcards and strips characters that would break PostgREST's or() syntax. */
const clean = (q: string) => q.replace(/[%_\\]/g, (c) => `\\${c}`).replace(/[(),*"]/g, " ").trim();
export const likeContains = (q: string) => `%${clean(q)}%`;
export const likeExact = (q: string) => clean(q);

/** "today", "3 days ago", "2 months ago". */
export function timeAgo(iso: string | null | undefined, now = Date.now()): string | null {
  if (!iso) return null;
  const days = Math.round((now - new Date(iso).getTime()) / 86_400_000);
  if (Number.isNaN(days)) return null;
  if (days <= 0) return "today";
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (days < 7) return rtf.format(-days, "day");
  if (days < 60) return rtf.format(-Math.round(days / 7), "week");
  if (days < 730) return rtf.format(-Math.round(days / 30), "month");
  return rtf.format(-Math.round(days / 365), "year");
}

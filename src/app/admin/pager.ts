/** Server-side pagination of the admin lists (?p=N in the URL, so it works without JS and survives a reload). */

/** "3" → 3, clamped to [1, pages]; anything else → 1. */
export function parsePage(raw: string | undefined, pages: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 1 ? Math.min(n, Math.max(1, pages)) : 1;
}

export const pageCount = (total: number, size: number) => Math.max(1, Math.ceil(total / size));

/** The page numbers to show: first, last and the neighbours of the current one, with "…" in the gaps.
 * pageWindow(6, 12) → [1, "…", 5, 6, 7, "…", 12]. A gap of a single page shows the number instead of "…". */
export function pageWindow(page: number, pages: number): (number | "…")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...keep].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  for (const p of sorted) {
    const prev = out.at(-1);
    if (typeof prev === "number" && p - prev === 2) out.push(prev + 1);
    else if (typeof prev === "number" && p - prev > 2) out.push("…");
    out.push(p);
  }
  return out;
}

/** The href of page p, keeping the other query params; page 1 has no ?p. */
export function pageHref(base: string, params: Record<string, string | undefined>, key: string, p: number, hash = ""): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && k !== key) q.set(k, v);
  if (p > 1) q.set(key, String(p));
  const s = q.toString();
  return `${base}${s ? `?${s}` : ""}${hash}`;
}

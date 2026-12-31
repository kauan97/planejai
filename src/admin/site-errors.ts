import type { D1Db } from "./store";

/** Errors in the visitors' browsers in a period (31/12/2026): what broke, where and how many times. */
export type SiteErrorRow = { kind: string; message: string; page: string; phone: number; computer: number; n: number; last: string };
export type SiteErrors = { total: number; screens: number; loads: number; rows: SiteErrorRow[] };

export const TOP_ERRORS = 8;

/** null = the table could not be read (before migration 0035 runs), which is not the same as "no errors". */
export async function siteErrors(db: D1Db, from: string, to: string): Promise<SiteErrors | null> {
  try {
    const [total, loads, rows] = await Promise.all([
      db
        .prepare("SELECT COALESCE(SUM(n), 0) AS n, COALESCE(SUM(CASE WHEN kind = 'tela' THEN n END), 0) AS screens FROM site_errors WHERE day >= ?1 AND day <= ?2")
        .bind(from, to)
        .first<{ n: number; screens: number }>(),
      db.prepare("SELECT COALESCE(SUM(n), 0) AS n FROM vitals WHERE metric = 'TTFB' AND day >= ?1 AND day <= ?2").bind(from, to).first<{ n: number }>(),
      db
        .prepare(
          `SELECT kind, message, page, COALESCE(SUM(CASE WHEN device = 'celular' THEN n END), 0) AS phone,
  COALESCE(SUM(CASE WHEN device = 'computador' THEN n END), 0) AS computer, SUM(n) AS n, MAX(day) AS last
FROM site_errors WHERE day >= ?1 AND day <= ?2 GROUP BY kind, message, page ORDER BY (kind = 'tela') DESC, SUM(n) DESC, last DESC LIMIT ${TOP_ERRORS}`,
        )
        .bind(from, to)
        .all<SiteErrorRow>(),
    ]);
    return { total: total?.n ?? 0, screens: total?.screens ?? 0, loads: loads?.n ?? 0, rows: rows.results };
  } catch {
    return null;
  }
}

import { DESTINATION_IDS } from "@/data/destinations";
import { fromThisSite } from "../evento/event";

/** "Este lugar fechou ou está errado?" (docs/desenho-d1-gravacao.md): a daily count per place, nothing about the person. */
/** "wrong" = any other wrong information; hours and location since 06/12/2026 (migration 0006). */
export const REPORT_KINDS = ["closed", "hours", "location", "wrong"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export const REPORT_UPSERT =
  "INSERT INTO place_reports (day, destino, place_id, kind, n, last_at) VALUES (?1, ?2, ?3, ?4, 1, ?5) ON CONFLICT (day, destino, place_id, kind) DO UPDATE SET n = n + 1, last_at = excluded.last_at";

/** The report as stored, or null when it is not a valid report from this site (slugs only, never free text). */
export function readReport(body: unknown, headers: Headers, siteHost: string): { destino: string; place: string; kind: ReportKind } | null {
  if (!fromThisSite(headers, siteHost)) return null;
  if (!body || typeof body !== "object") return null;
  const { destino, place, kind } = body as Record<string, unknown>;
  if (typeof destino !== "string" || !(DESTINATION_IDS as readonly string[]).includes(destino)) return null;
  if (typeof place !== "string" || !/^[a-z0-9][a-z0-9-]{1,79}$/.test(place)) return null;
  if (!REPORT_KINDS.includes(kind as ReportKind)) return null;
  return { destino, place, kind: kind as ReportKind };
}

/** Reports older than 24 months go (privacy page); run on ~1% of writes instead of a cron job. */
export const REPORT_PRUNE = "DELETE FROM place_reports WHERE day < date('now', '-24 months')";

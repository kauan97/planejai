/**
 * The admin bell (migrations/0009_metrics.sql admin_feed), written by the public routes. Never breaks the caller:
 * every helper swallows its own errors. The same thing on the same day is one row with a count, and a new hit marks
 * it unseen again.
 */
import { DESTINATIONS } from "@/data/destinations";
import { brDay } from "@/app/api/day";

export type FeedKind = "avaliacao" | "curtida" | "reporte" | "marco" | "negocio";

export type FeedDb = {
  prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown> } };
};

export const FEED_UPSERT =
  "INSERT INTO admin_feed (kind, dedupe, n, title, detail, href, created_at, updated_at) VALUES (?1, ?2, 1, ?3, ?4, ?5, ?6, ?6) " +
  "ON CONFLICT (dedupe) DO UPDATE SET n = n + 1, detail = excluded.detail, updated_at = excluded.updated_at, seen_at = NULL";
export const FEED_PRUNE = "DELETE FROM admin_feed WHERE created_at < datetime('now', '-90 days')";

export async function addFeed(
  db: FeedDb | undefined,
  item: { kind: FeedKind; dedupe: string; title: string; detail?: string | null; href?: string | null },
  now = new Date(),
): Promise<void> {
  if (!db) return;
  try {
    await db.prepare(FEED_UPSERT).bind(item.kind, item.dedupe, item.title, item.detail ?? null, item.href ?? null, now.toISOString()).run();
    if (Math.random() < 0.01) await db.prepare(FEED_PRUNE).bind().run();
  } catch {
    // The bell never breaks a vote, a rating or a report.
  }
}

export const today = (now = new Date()) => brDay(now);

/** "florianopolis" → "Floripa", for bell titles (stored text, so it is resolved at write time). */
export const cityName = (id: string) => (id in DESTINATIONS ? DESTINATIONS[id as keyof typeof DESTINATIONS].shortName : id);

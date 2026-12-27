/**
 * Ceiling of journey_events over 24 h (26/12/2026). D1's free plan writes 100k rows a day for the whole site, and an
 * event costs about 4 (the row and its 3 indexes) plus as many when it is pruned. The limit per connection lets a short
 * burst or many connections pass; this stops the history before it takes the quota from the itinerary links, the
 * ratings and the business sign-ups. The busiest real day had 495 events (26/12/2026).
 */
export const JOURNEY_CEILING = 8_000;
/** Bounded, so a count never reads more than the ceiling. A rolling day: `at` may be hours old, so "today" could be dodged. */
export const JOURNEY_COUNT = `SELECT COUNT(*) AS n FROM (SELECT 1 FROM journey_events WHERE at >= ?1 LIMIT ${JOURNEY_CEILING})`;

/** Counting reads the day's rows, so each Worker instance keeps its count and adds what it writes. */
const RECOUNT_MS = 10 * 60_000;
const RECOUNT_WRITTEN = 500;
/** Once full, the count waits longer: rows only leave the window as the hours pass. */
const FULL_MS = 60 * 60_000;

export type CeilingDb = { prepare(sql: string): { bind(...values: unknown[]): { first<T>(): Promise<T | null> } } };

let last: { at: number; n: number; written: number } | null = null;

/** Whether the history already took its share of the day. An error in the count never stops the writing. */
export async function journeyFull(db: CeilingDb, now = Date.now()): Promise<boolean> {
  const full = last !== null && last.n >= JOURNEY_CEILING;
  const stale = !last || now - last.at > (full ? FULL_MS : RECOUNT_MS) || (!full && last.written >= RECOUNT_WRITTEN);
  if (stale) {
    try {
      const row = await db.prepare(JOURNEY_COUNT).bind(new Date(now - 86_400_000).toISOString()).first<{ n: number }>();
      last = { at: now, n: row?.n ?? 0, written: 0 };
    } catch {
      return false;
    }
  }
  return last !== null && last.n + last.written >= JOURNEY_CEILING;
}

/** Events this instance has just written. */
export function countWritten(events: number): void {
  if (last) last.written += events;
}

/** Tests only. */
export function resetCeiling(): void {
  last = null;
}

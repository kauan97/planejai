/**
 * Cache of the rows read for a box (Foursquare and Overture). The file keeps its own box: until 12/12/2026 it was
 * a bare array, so a destination that grew, or a new city outside the old box, came out incomplete with no error.
 */

/** [west, south, east, north] */
export type Box = readonly [number, number, number, number];

/** The box around every destination: one query serves them all. */
export const boxAround = (boxes: readonly Box[]): Box => [
  Math.min(...boxes.map((b) => b[0])),
  Math.min(...boxes.map((b) => b[1])),
  Math.max(...boxes.map((b) => b[2])),
  Math.max(...boxes.map((b) => b[3])),
];

/** Rows of a cache file, or null when it does not cover the box needed now (or does not say what it covers). */
export function cachedRows<T>(raw: unknown, needed: Box): T[] | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const { box, rows } = raw as { box?: Box; rows?: T[] };
  if (!box || !rows) return null;
  return box[0] <= needed[0] && box[1] <= needed[1] && box[2] >= needed[2] && box[3] >= needed[3] ? rows : null;
}

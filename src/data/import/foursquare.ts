/**
 * Foursquare OS Places (Apache 2.0) as a second source (data plan, steps 1 and 2, 04/12/2026).
 * Pure functions here; the query runs in foursquare-run.ts.
 *
 * What it gives us, nothing more:
 *  - overture_confirmed: an Overture place that Foursquare also lists, open, with the same name within
 *    MATCH_KM. With Overture's own confidence, this is the "two sources" the engine needs to pick it.
 *  - closed: one of our places (OSM or Overture) whose Foursquare twin carries date_closed and no open twin.
 *  - nightlife: open night clubs and beach clubs, for the curation list (never picked by the engine).
 */
import type { FoursquareFile, OverturePlace } from "../schemas";
import { haversine } from "./origins";
import { sameName } from "./overture";

export const MATCH_KM = 0.08;
/** A twin last refreshed before this proves nothing about today (calibrated 04/12/2026: ~90% are from 2025-26). */
export const RECENT = "2025-01-01";
const NIGHTLIFE = /> (night ?club|beach club)$/i;
/** Adult venues are not part of a family travel planner's curation list. */
const ADULT = /suruba|swing|strip|priv[eê]|motel|boate de/i;

export type FsqRow = {
  id: string;
  name: string | null;
  lat: number;
  lng: number;
  locality: string | null;
  closed: string | null;
  refreshed: string | null;
  website: string | null;
  /** "Dining and Drinking > Bar > Beach Bar" */
  categories: string[];
};
type Ours = { id: string; name: string; geo: { lat: number; lng: number } };

const CELL = 0.001; // ~110 m: a match within 80 m is in the same or a neighbor cell
const cellKey = (lat: number, lng: number) => `${Math.floor(lat / CELL)}:${Math.floor(lng / CELL)}`;

function index(rows: FsqRow[]): (geo: { lat: number; lng: number }) => FsqRow[] {
  const grid = new Map<string, FsqRow[]>();
  for (const r of rows) {
    if (!r.name) continue;
    const k = cellKey(r.lat, r.lng);
    grid.set(k, [...(grid.get(k) ?? []), r]);
  }
  return ({ lat, lng }) => {
    const out: FsqRow[] = [];
    const [y, x] = [Math.floor(lat / CELL), Math.floor(lng / CELL)];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.push(...(grid.get(`${y + dy}:${x + dx}`) ?? []));
    return out;
  };
}

/** Foursquare rows with the same name within MATCH_KM of a place. */
export function twinsOf(near: (geo: { lat: number; lng: number }) => FsqRow[], p: Ours): FsqRow[] {
  return near(p.geo).filter((r) => sameName(r.name!, p.name) && haversine(r, p.geo) <= MATCH_KM);
}

const round = (n: number) => Math.round(n * 1e5) / 1e5;

export function buildFoursquareFile(release: string, rows: FsqRow[], osm: Ours[], overture: OverturePlace[]): FoursquareFile {
  const near = index(rows);
  const overture_confirmed: Record<string, string> = {};
  const closed: FoursquareFile["closed"] = [];
  const check = (p: Ours) => {
    const twins = twinsOf(near, p);
    const open = twins.find((r) => !r.closed && (r.refreshed ?? "") >= RECENT);
    const gone = twins.find((r) => r.closed);
    if (!twins.some((r) => !r.closed) && gone) closed.push({ id: p.id, fsq_id: gone.id, date_closed: gone.closed! });
    return open;
  };
  for (const p of osm) check(p);
  for (const p of overture) {
    const open = check(p);
    if (open) overture_confirmed[p.id] = open.id;
  }
  const nightlife = rows
    .filter((r) => r.name && !r.closed && (r.refreshed ?? "") >= RECENT && !ADULT.test(r.name) && r.categories.some((c) => NIGHTLIFE.test(c)))
    .map((r) => ({ fsq_id: r.id, name: r.name!, geo: { lat: round(r.lat), lng: round(r.lng) }, category: r.categories.find((c) => NIGHTLIFE.test(c))!, locality: r.locality, website: r.website }))
    .sort((a, b) => a.fsq_id.localeCompare(b.fsq_id));
  return {
    release,
    sources: [{ type: "foursquare", ref: `foursquare/fsq-os-places release ${release} (Apache-2.0, © Foursquare Labs, Inc.)`, fetched_at: release }],
    overture_confirmed: Object.fromEntries(Object.entries(overture_confirmed).sort(([a], [b]) => a.localeCompare(b))),
    closed: closed.sort((a, b) => a.id.localeCompare(b.id)),
    nightlife,
  };
}

/**
 * Puts area and line places on their own shape (04/12/2026). Overpass "out center" gives the middle of the
 * bounding box: for a crescent beach (Praia Central de BC) or a bent trail that point falls in the sea or
 * off the path. For each beach, attraction and trail mapped as a way/relation, read its geometry from the
 * OSM API: an area whose box center is outside it, and every line, gets the nearest point of its outline.
 * Results go to data/<destino>/geo-fixes.json (applied again by every import, run.ts) and to the candidates.
 *
 *   npm run data:fix-geo -- --all      (then npm run data:runtime)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { DESTINATION_IDS, DESTINATIONS, isDestinationId } from "../destinations";
import { createFetcher, type Fetcher } from "./http";

const KINDS = ["beach", "attraction", "trail"] as const;
const API = "https://api.openstreetmap.org/api/0.6";
/** Moves under this are noise (the box center already sits on the shape). */
const MIN_MOVE_M = 25;

type LatLng = { lat: number; lng: number };
export type GeoFix = { lat: number; lng: number; from: LatLng; osm: string; reason: "outside" | "line" };
type OsmElement = { type: "node" | "way" | "relation"; id: number; lat?: number; lon?: number; nodes?: number[]; members?: { type: string; ref: number; role: string }[]; tags?: Record<string, string> };

/** Local metres around a reference latitude (fine at the scale of a beach). */
const toXY = (p: LatLng, lat0: number) => ({ x: p.lng * 111320 * Math.cos((lat0 * Math.PI) / 180), y: p.lat * 110540 });
const toLL = (x: number, y: number, lat0: number): LatLng => ({ lat: y / 110540, lng: x / (111320 * Math.cos((lat0 * Math.PI) / 180)) });

/** Even-odd test over every segment of the outline (rings may come in any order). */
export function inside(p: LatLng, segments: [LatLng, LatLng][]): boolean {
  let c = false;
  for (const [a, b] of segments) if (a.lat > p.lat !== b.lat > p.lat && p.lng < ((b.lng - a.lng) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lng) c = !c;
  return c;
}

/** Nearest point of the outline (on its segments) to p, and how far it is in metres. */
export function nearestOnSegments(p: LatLng, segments: [LatLng, LatLng][]): { point: LatLng; metres: number } {
  const P = toXY(p, p.lat);
  let best = { point: p, metres: Infinity };
  for (const [a, b] of segments) {
    const A = toXY(a, p.lat);
    const B = toXY(b, p.lat);
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const len = dx * dx + dy * dy;
    const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((P.x - A.x) * dx + (P.y - A.y) * dy) / len));
    const x = A.x + t * dx;
    const y = A.y + t * dy;
    const metres = Math.hypot(P.x - x, P.y - y);
    if (metres < best.metres) best = { point: toLL(x, y, p.lat), metres };
  }
  return best;
}

/** Segments of a way or relation (outer and unlabeled member ways), and whether it is an area. */
function shapeOf(elements: OsmElement[], ref: string): { segments: [LatLng, LatLng][]; area: boolean } {
  const nodes = new Map(elements.filter((e) => e.type === "node").map((e) => [e.id, { lat: e.lat!, lng: e.lon! }]));
  const ways = new Map(elements.filter((e) => e.type === "way").map((e) => [e.id, e]));
  const [type, idText] = ref.split("/");
  const id = Number(idText);
  const root = elements.find((e) => e.type === type && e.id === id);
  if (!root) return { segments: [], area: false };
  const memberWays = type === "way" ? [root] : (root.members ?? []).filter((m) => m.type === "way" && m.role !== "inner").map((m) => ways.get(m.ref)).filter((w): w is OsmElement => Boolean(w));
  const segments: [LatLng, LatLng][] = [];
  for (const w of memberWays) {
    const pts = (w.nodes ?? []).map((n) => nodes.get(n)).filter((x): x is LatLng => Boolean(x));
    for (let i = 1; i < pts.length; i++) segments.push([pts[i - 1]!, pts[i]!]);
  }
  const closedWay = type === "way" && root.nodes && root.nodes.length > 3 && root.nodes[0] === root.nodes[root.nodes.length - 1];
  const area = type === "relation" ? root.tags?.type === "multipolygon" || root.tags?.type === "boundary" : Boolean(closedWay) && root.tags?.highway === undefined;
  return { segments, area };
}

export async function fixFor(fetcher: Fetcher, ref: string, center: LatLng, kind: string): Promise<GeoFix | null> {
  const res = await fetcher(`${API}/${ref}/full.json`);
  const { segments, area } = shapeOf((JSON.parse(res.body) as { elements: OsmElement[] }).elements, ref);
  if (!segments.length) return null;
  if (area && kind !== "trail" && inside(center, segments)) return null;
  const near = nearestOnSegments(center, segments);
  if (near.metres < MIN_MOVE_M) return null;
  const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
  return { lat: r6(near.point.lat), lng: r6(near.point.lng), from: center, osm: ref, reason: area && kind !== "trail" ? "outside" : "line" };
}

/** Applies a destination's fixes to a list of candidates (used here and by every import). */
export function applyGeoFixes<T extends { id: string; geo: LatLng }>(list: T[], fixes: Record<string, GeoFix>): T[] {
  return list.map((p) => (fixes[p.id] ? { ...p, geo: { lat: fixes[p.id]!.lat, lng: fixes[p.id]!.lng } } : p));
}

export const geoFixesPath = (dataDir: string) => join(dataDir, "geo-fixes.json");
export const readGeoFixes = (dataDir: string): Record<string, GeoFix> => (existsSync(geoFixesPath(dataDir)) ? JSON.parse(readFileSync(geoFixesPath(dataDir), "utf8")) : {});

async function main() {
  const { values } = parseArgs({ options: { dest: { type: "string" }, all: { type: "boolean", default: false } } });
  const ids = values.all ? [...DESTINATION_IDS] : values.dest && isDestinationId(values.dest) ? [values.dest] : null;
  if (!ids) throw new Error("use --dest=<id> ou --all");
  const fetcher = createFetcher({ cacheDir: ".cache/http", minIntervalMs: 1100, log: (m) => console.log(m) });
  for (const id of ids) {
    const dir = DESTINATIONS[id].dataDir;
    const fixes: Record<string, GeoFix> = readGeoFixes(dir);
    for (const kind of KINDS) {
      const file = join(dir, "candidates", `${kind}.json`);
      if (!existsSync(file)) continue;
      const list = JSON.parse(readFileSync(file, "utf8")) as { id: string; osm?: string; geo: LatLng }[];
      for (const p of list) {
        if (!p.osm || !/^(way|relation)\//.test(p.osm) || fixes[p.id]) continue;
        try {
          const fix = await fixFor(fetcher, p.osm, p.geo, kind);
          if (fix) {
            fixes[p.id] = fix;
            console.log(`${id}/${p.id}: ${fix.reason}, movido`);
          }
        } catch (e) {
          console.log(`${id}/${p.id}: sem geometria (${e instanceof Error ? e.message : e})`);
        }
      }
      writeFileSync(file, `${JSON.stringify(applyGeoFixes(list, fixes), null, 2)}\n`);
    }
    const sorted = Object.fromEntries(Object.entries(fixes).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(geoFixesPath(dir), `${JSON.stringify(sorted, null, 2)}\n`);
    console.log(`${id}: ${Object.keys(sorted).length} pontos corrigidos`);
  }
}

if (process.argv[1]?.endsWith("fix-geo.ts")) main().catch((e) => {
  console.error(`✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});

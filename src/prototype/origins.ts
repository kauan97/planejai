/**
 * Origins the engine and the planner read (every Brazilian municipality + a few foreign cities),
 * shared by the server and the browser. No zod: this runs in the client bundle.
 *
 * Two shapes, both built by `npm run data:runtime` from data/br:
 * - the search index (code + name, ~55 KB gzip), loaded by the planner only;
 * - one shard per state ("42" = SC, IBGE prefix) or "ext" abroad, with coordinates and the nearest
 *   airport (2–8 KB). The itinerary loads only the shard of the trip's origin.
 * Who loads them differs (data.ts on the server and in tests, load-client.ts in the browser).
 */
import { haversineKm } from "./cities";

/** Curated route (data/br/airport-routes.json); `sure` = the source is good enough to state a nonstop. */
export type AirportRoute = { service: boolean; direct: [to: string, seasonal: boolean][]; via: string | null; sure: boolean };
export type Airport = { iata: string; city: string; lat: number; lng: number; size: "large" | "medium" | "small"; route: AirportRoute | null };
export type Origin = {
  id: string;
  name: string;
  /** UF in Brazil, country abroad: "Lages, SC", "Buenos Aires, Argentina". */
  region: string;
  lat: number;
  lng: number;
  /** Airports with scheduled flights in the same country within 300 km (straight line), nearest first. */
  airports: { airport: Airport; km: number }[];
  /** DeÔnibus search slug ("curitiba-pr-todos"), only where data/br/deonibus.json checked one. */
  deonibus?: string;
};

/** Same layout as RuntimeOrigins in runtime.ts (tuples keep 5.5k rows small). */
export type OriginShard = {
  airports: [iata: string, city: string, lat: number, lng: number, size: Airport["size"], route: AirportRoute | null][];
  origins: (
    | [id: string, name: string, region: string, lat: number, lng: number, airports: [index: number, km: number][]]
    | [id: string, name: string, region: string, lat: number, lng: number, airports: [index: number, km: number][], deonibus: string]
  )[];
};
export type OriginIndex = {
  /** Box of each shard: [minLat, maxLat, minLng, maxLng]. Geolocation loads the shards around the point. */
  bounds: Record<string, [number, number, number, number]>;
  /** Largest population first. Region only for foreign cities (Brazil: from the code prefix). */
  origins: ([id: string, name: string] | [id: string, name: string, region: string])[];
};

/** São Paulo: the fallback for a missing or unknown origin. */
export const DEFAULT_ORIGIN = "3550308";

/** UF by IBGE state prefix (first 2 digits of the municipality code). */
export const UF_BY_PREFIX: Record<string, string> = {
  "11": "RO", "12": "AC", "13": "AM", "14": "RR", "15": "PA", "16": "AP", "17": "TO",
  "21": "MA", "22": "PI", "23": "CE", "24": "RN", "25": "PB", "26": "PE", "27": "AL", "28": "SE", "29": "BA",
  "31": "MG", "32": "ES", "33": "RJ", "35": "SP", "41": "PR", "42": "SC", "43": "RS",
  "50": "MS", "51": "MT", "52": "GO", "53": "DF",
};

/** Slugs of the old fixed list (before 09/11/2026): links already shared keep working. */
export const LEGACY_ORIGINS: Record<string, string> = {
  "porto-alegre": "4314902", "caxias-do-sul": "4305108", joinville: "4209102", blumenau: "4202404", chapeco: "4204202",
  florianopolis: "4205407", curitiba: "4106902", londrina: "4113700", maringa: "4115200", "sao-paulo": "3550308",
  campinas: "3509502", "rio-de-janeiro": "3304557", "belo-horizonte": "3106200", brasilia: "5300108", goiania: "5208707",
  "campo-grande": "5002704", salvador: "2927408", recife: "2611606", fortaleza: "2304400", manaus: "1302603",
  "buenos-aires": "ext-buenos-aires",
};

const ORIGIN_ID = /^(\d{7}|ext-[a-z0-9]+(?:-[a-z0-9]+)*)$/;

/** URL value → origin id: legacy slugs are mapped, anything else malformed falls back to São Paulo. */
export function normalizeOriginId(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_ORIGIN;
  if (value in LEGACY_ORIGINS) return LEGACY_ORIGINS[value]!;
  return ORIGIN_ID.test(value) ? value : DEFAULT_ORIGIN;
}

export const originShardKey = (id: string) => (id.startsWith("ext-") ? "ext" : id.slice(0, 2));

const shards = new Map<string, Map<string, Origin>>();
let index: { entries: { id: string; name: string; region: string; key: string }[]; bounds: OriginIndex["bounds"] } | null = null;

export function registerOriginShard(key: string, raw: OriginShard): void {
  const airports: Airport[] = raw.airports.map(([iata, city, lat, lng, size, route]) => ({ iata, city, lat, lng, size, route }));
  shards.set(
    key,
    new Map(
      raw.origins.map(([id, name, region, lat, lng, near, deonibus]) => [
        id,
        { id, name, region, lat, lng, airports: near.map(([i, km]) => ({ airport: airports[i]!, km })), ...(deonibus ? { deonibus } : {}) },
      ]),
    ),
  );
}

/** Server and tests: the full file, split by shard as the browser sees it. */
export function registerAllOrigins(raw: OriginShard): void {
  const byKey = new Map<string, OriginShard["origins"]>();
  for (const row of raw.origins) {
    const key = originShardKey(row[0]);
    byKey.set(key, [...(byKey.get(key) ?? []), row]);
  }
  for (const [key, origins] of byKey) registerOriginShard(key, { airports: raw.airports, origins });
}

export function registerOriginIndex(raw: OriginIndex): void {
  index = {
    bounds: raw.bounds,
    entries: raw.origins.map(([id, name, region]) => ({ id, name, region: region ?? UF_BY_PREFIX[id.slice(0, 2)] ?? "", key: normalizeName(name) })),
  };
}

export const isShardLoaded = (key: string) => shards.has(key);
export const isOriginIndexLoaded = () => index !== null;

/** The origin, when its shard is loaded. */
export const originById = (id: string): Origin | null => shards.get(originShardKey(id))?.get(id) ?? null;

/** Name shown before (or without) the shard: from the index, when the planner loaded it. */
export function originLabelById(id: string): string | null {
  const hit = index?.entries.find((e) => e.id === id);
  return hit ? `${hit.name}, ${hit.region}` : null;
}

export const originLabel = (o: Pick<Origin, "name" | "region">) => `${o.name}, ${o.region}`;

/** Lowercase, no accents, single spaces: "São José " → "sao jose". */
export function normalizeName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export type OriginHit = { id: string; name: string; region: string };

/**
 * Search: every word of the query must start a word of the name ("s jose" finds "São José"),
 * or the query may start the whole name. A trailing ", sc" or " sc" narrows by UF.
 * Results keep the index order (largest population first).
 */
export function searchOrigins(query: string, limit = 8): OriginHit[] {
  if (!index) return [];
  let q = normalizeName(query);
  if (!q) return [];
  let region: string | null = null;
  const uf = /^(.*\S)\s+([a-z]{2})$/.exec(q);
  if (uf && Object.values(UF_BY_PREFIX).includes(uf[2]!.toUpperCase())) {
    region = uf[2]!.toUpperCase();
    q = uf[1]!;
  }
  const words = q.split(" ");
  // Tiers: exact name, name starting with the query, every word matching; each tier by population.
  const tiers: OriginHit[][] = [[], [], []];
  for (const e of index.entries) {
    if (region && e.region !== region) continue;
    const tier = e.key === q ? 0 : e.key.startsWith(q) ? 1 : words.every((w) => e.key.split(" ").some((n) => n.startsWith(w))) ? 2 : -1;
    if (tier < 0 || tiers[tier]!.length >= limit) continue;
    tiers[tier]!.push({ id: e.id, name: e.name, region: e.region });
  }
  return tiers.flat().slice(0, limit);
}

/** Shards whose box (plus a margin) contains the point: the ones geolocation must load. */
export function shardsAround(lat: number, lng: number, marginDeg = 0.6): string[] {
  if (!index) return [];
  return Object.entries(index.bounds)
    .filter(([, [minLat, maxLat, minLng, maxLng]]) => lat >= minLat - marginDeg && lat <= maxLat + marginDeg && lng >= minLng - marginDeg && lng <= maxLng + marginDeg)
    .map(([key]) => key);
}

/** A loaded origin by municipality name and state (geolocation: the city the point is in). */
export function loadedOriginNamed(name: string, uf: string): Origin | null {
  const key = normalizeName(name);
  for (const shard of shards.values()) for (const o of shard.values()) if (normalizeName(o.name) === key && (!uf || o.region === uf)) return o;
  return null;
}

/** Nearest seat among the loaded shards (geolocation: "Usar minha localização"). */
export function nearestLoadedOrigin(lat: number, lng: number): Origin | null {
  let best: Origin | null = null;
  let bestKm = Infinity;
  for (const shard of shards.values()) {
    for (const o of shard.values()) {
      const km = haversineKm({ lat, lng }, o);
      if (km < bestKm) {
        bestKm = km;
        best = o;
      }
    }
  }
  return best;
}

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
  /** Bus tickets by destination, only where data/br/deonibus.json found buses on sale. */
  buses?: Record<string, BusPlan>;
};

/** One bus ticket: the two slugs of its DeÔnibus page, the cities, and whether the way back has a page too. */
export type BusLeg = { from: string; to: string; leaves: string; arrives: string; back: boolean };
/** One or two tickets. `start`: the neighbor city where the trip begins, when the traveler's own sells nothing. */
export type BusPlan = { start?: string; legs: BusLeg[] };
/** Bus plans packed for the browser: each origin row points into `plans`, plans into `legs`, legs into `stops`. */
export type BusTable = {
  to: string[];
  stops: [slug: string, city: string][];
  legs: [from: number, to: number, back: 0 | 1][];
  plans: { start?: string; legs: number[] }[];
};
export const emptyBusTable = (to: string[]): BusTable => ({ to, stops: [], legs: [], plans: [] });

/** Adds the plans of one origin to the table and returns its row: the plan of each destination, -1 = none. */
export function packBuses(table: BusTable, buses: Record<string, BusPlan>): number[] {
  const put = <T>(list: T[], item: T) => {
    const key = JSON.stringify(item);
    const at = list.findIndex((x) => JSON.stringify(x) === key);
    return at >= 0 ? at : list.push(item) - 1;
  };
  return table.to.map((dest) => {
    const plan = buses[dest];
    if (!plan) return -1;
    const legs = plan.legs.map((l) => put(table.legs, [put(table.stops, [l.from, l.leaves]), put(table.stops, [l.to, l.arrives]), l.back ? 1 : 0]));
    return put(table.plans, plan.start ? { start: plan.start, legs } : { legs });
  });
}

export function unpackBuses(table: BusTable, row: number[]): Record<string, BusPlan> {
  const out: Record<string, BusPlan> = {};
  row.forEach((at, i) => {
    const plan = table.plans[at];
    if (!plan) return;
    const legs = plan.legs.map((l): BusLeg => {
      const [from, to, back] = table.legs[l]!;
      return { from: table.stops[from]![0], to: table.stops[to]![0], leaves: table.stops[from]![1], arrives: table.stops[to]![1], back: back === 1 };
    });
    out[table.to[i]!] = plan.start ? { start: plan.start, legs } : { legs };
  });
  return out;
}

/** Same layout as RuntimeOrigins in runtime.ts (tuples keep 5.5k rows small). */
/** Abroad (E3, data/br/border-routes.json and border-notices.json): only the "ext" shard carries it. */
export type Abroad = {
  /** Wait per crossing (estimate): [low season, high season, high-season months]. */
  customsHours: [low: number, high: number, highMonths: number[]];
  /** [label, url, date] of the road km. */
  source: [label: string, url: string, date: string];
  /** origin → destination → [road km, border crossings]. */
  routes: Record<string, Record<string, [km: number, crossings: string[]]>>;
  /** Country code → "Antes de cruzar" lines [text, url, checked date, only by car, only with children] (Spanish). */
  notices: Record<string, [text: string, url: string, date: string, carOnly: boolean, kidsOnly: boolean][]>;
};
export type OriginShard = {
  abroad?: Abroad;
  buses?: BusTable;
  airports: [iata: string, city: string, lat: number, lng: number, size: Airport["size"], route: AirportRoute | null][];
  origins: (
    | [id: string, name: string, region: string, lat: number, lng: number, airports: [index: number, km: number][]]
    | [id: string, name: string, region: string, lat: number, lng: number, airports: [index: number, km: number][], buses: number[]]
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
let index: { entries: { id: string; name: string; region: string; key: string; alias: string | null }[]; bounds: OriginIndex["bounds"] } | null = null;

let abroad: Abroad | null = null;

/** Road route from a foreign origin to a destination, when the "ext" shard is loaded. */
export function borderRoute(originId: string, destinationId: string, month = 4): { km: number; crossings: string[]; customsHours: number } | null {
  const r = abroad?.routes[originId]?.[destinationId];
  if (!r || !abroad) return null;
  const [low, high, highMonths] = abroad.customsHours;
  return { km: r[0], crossings: r[1], customsHours: highMonths.includes(month) ? high : low };
}

/** Country code of a foreign origin, from its region ("Argentina" → "AR"). */
const COUNTRY_CODE: Record<string, string> = { Argentina: "AR", Uruguai: "UY", Paraguai: "PY", Chile: "CL" };
export const originCountry = (o: Pick<Origin, "id" | "region">) => (o.id.startsWith("ext-") ? (COUNTRY_CODE[o.region] ?? null) : "BR");

/** Whose holidays give the traveler days off (dates.ts): Argentina, Uruguay and Paraguay have theirs; the rest uses Brazil's. */
export function holidayCountryOf(o: Pick<Origin, "id" | "region"> | null): "BR" | "AR" | "UY" | "PY" {
  const c = o ? originCountry(o) : null;
  return c === "AR" || c === "UY" || c === "PY" ? c : "BR";
}

/** "Antes de cruzar" lines for a country, when the "ext" shard is loaded. */
/** By road only (a flight has the airline's own check); vehicle papers only by car, the minors' permit only with children. */
export function borderNotices(country: string | null, mode: "own_car" | "bus" | "flight" | "local" = "own_car", kids = true): { text: string; url: string; date: string }[] {
  if (!country || (mode !== "own_car" && mode !== "bus")) return [];
  return (abroad?.notices[country] ?? [])
    .filter(([, , , carOnly, kidsOnly]) => (mode === "own_car" || !carOnly) && (kids || !kidsOnly))
    .map(([text, url, date]) => ({ text, url, date }));
}

export function registerOriginShard(key: string, raw: OriginShard): void {
  if (raw.abroad) abroad = raw.abroad;
  const airports: Airport[] = raw.airports.map(([iata, city, lat, lng, size, route]) => ({ iata, city, lat, lng, size, route }));
  shards.set(
    key,
    new Map(
      raw.origins.map(([id, name, region, lat, lng, near, buses]) => [
        id,
        { id, name, region, lat, lng, airports: near.map(([i, km]) => ({ airport: airports[i]!, km })), ...(buses && raw.buses ? { buses: unpackBuses(raw.buses, buses) } : {}) },
      ]),
    ),
  );
}

export function registerOriginIndex(raw: OriginIndex): void {
  index = {
    bounds: raw.bounds,
    entries: raw.origins.map(([id, name, region]) => ({ id, name, region: region ?? UF_BY_PREFIX[id.slice(0, 2)] ?? "", key: normalizeName(name), alias: ES_NAMES[name] ? normalizeName(ES_NAMES[name]) : null })),
  };
}

export const isShardLoaded = (key: string) => shards.has(key);
/** Every origin, by population (null until the index loads). */
export const originIndexEntries = () => index?.entries ?? null;
export const isOriginIndexLoaded = () => index !== null;

/** The origin, when its shard is loaded. */
export const originById = (id: string): Origin | null => shards.get(originShardKey(id))?.get(id) ?? null;

/** Name shown before (or without) the shard: from the index, when the planner loaded it. */
export function originLabelById(id: string, lang: string = "pt"): string | null {
  const hit = index?.entries.find((e) => e.id === id);
  return hit ? originLabel(hit, lang) : null;
}

/**
 * Spanish names of the foreign cities and countries the data writes in Portuguese (E3, 19/12/2026): the
 * Spanish screens say "Montevideo, Uruguay". Brazilian municipalities keep their name in both languages.
 */
const ES_NAMES: Record<string, string> = { "Montevidéu": "Montevideo", "Assunção": "Asunción" };
const ES_REGIONS: Record<string, string> = { Uruguai: "Uruguay", Paraguai: "Paraguay" };
export const localOriginName = (name: string, lang: string = "pt") => (lang === "es" ? (ES_NAMES[name] ?? name) : name);
export const localRegion = (region: string, lang: string = "pt") => (lang === "es" ? (ES_REGIONS[region] ?? region) : region);

export const originLabel = (o: Pick<Origin, "name" | "region">, lang: string = "pt") => `${localOriginName(o.name, lang)}, ${localRegion(o.region, lang)}`;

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
export function searchOrigins(query: string, limit = 8, lang: string = "pt"): OriginHit[] {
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
    const tierOf = (key: string) => (key === q ? 0 : key.startsWith(q) ? 1 : words.every((w) => key.split(" ").some((n) => n.startsWith(w))) ? 2 : -1);
    // "Montevideo" and "Asunción" find the city in either language.
    const found = [tierOf(e.key), e.alias ? tierOf(e.alias) : -1].filter((t) => t >= 0);
    const tier = found.length ? Math.min(...found) : -1;
    if (tier < 0 || tiers[tier]!.length >= limit) continue;
    tiers[tier]!.push({ id: e.id, name: localOriginName(e.name, lang), region: localRegion(e.region, lang) });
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

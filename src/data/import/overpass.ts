import type { CandidateKind } from "../schemas";
import { fetchJson, type Fetcher } from "./http";

/** Override with OVERPASS_URL when the public instance is overloaded (e.g. a mirror). The cache key includes the URL. */
export const OVERPASS_URL = process.env.OVERPASS_URL ?? "https://overpass-api.de/api/interpreter";

/**
 * OSM selectors per kind. Each one is applied inside the municipality area.
 * `tourism=motel` is left out on purpose: in Brazil a motel is not tourist lodging.
 * `boat_tour` is not here: boat tours come from affiliates and manual registration.
 */
export const SELECTORS: Record<CandidateKind, string[]> = {
  // Some well-known beaches (Praia Mole) exist only as a locality node, not as natural=beach.
  beach: ['nwr["natural"="beach"]["name"]', 'node["place"~"^(neighbourhood|locality|hamlet)$"]["name"~"^praia ",i]'],
  trail: ['relation["route"="hiking"]["name"]', 'way["highway"~"^(path|footway|track)$"]["name"~"^trilha",i]'],
  restaurant: ['nwr["amenity"~"^(restaurant|cafe)$"]["name"]'],
  bar: ['nwr["amenity"~"^(bar|pub|biergarten|nightclub)$"]["name"]'],
  attraction: [
    'nwr["tourism"~"^(viewpoint|museum|attraction|gallery)$"]["name"]',
    'nwr["historic"]["name"]',
    'nwr["amenity"="marketplace"]["name"]',
    'nwr["leisure"="park"]["name"]',
  ],
  lodging: ['nwr["tourism"~"^(hotel|guest_house|hostel|apartment|chalet)$"]["name"]'],
  car_rental: ['nwr["amenity"="car_rental"]["name"]'],
  transit_hub: ['nwr["aeroway"="aerodrome"]["iata"]', 'nwr["amenity"="bus_station"]["name"]'],
};

/** Kinds whose OSM objects are often split into pieces with the same name (beach segments, trail ways). */
export const MERGEABLE_KINDS = new Set<CandidateKind>(["beach", "trail"]);
export const MERGE_DISTANCE_KM = 1.5;

/** Tags kept on candidates. Everything else in OSM is noise for the enrichment step. */
export const KEPT_TAGS = [
  "access",
  "addr:housenumber",
  "addr:street",
  "addr:suburb",
  "aeroway",
  "amenity",
  "beds",
  "charge",
  "contact:instagram",
  "contact:phone",
  "contact:website",
  "cuisine",
  "description",
  "ele",
  "diet:vegan",
  "diet:vegetarian",
  "dog",
  "fee",
  "heritage",
  "historic",
  "iata",
  "internet_access",
  "leisure",
  "lifeguard",
  "lit",
  "natural",
  "opening_hours",
  "outdoor_seating",
  "phone",
  "place",
  "reservation",
  "rooms",
  "route",
  "sac_scale",
  "sport",
  "stars",
  "start_date",
  "supervised",
  "surface",
  "takeaway",
  "tourism",
  "trail_visibility",
  "waterway",
  "website",
  "wheelchair",
  "wikidata",
  "wikipedia",
] as const;

export type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

export type OverpassResponse = { elements: OverpassElement[] };

export type RawPlace = {
  kind: CandidateKind;
  name: string;
  /** Primary ref first; merged pieces after it. */
  refs: string[];
  lat: number;
  lng: number;
  tags: Record<string, string>;
};

export const areaId = (relation: number) => 3_600_000_000 + relation;

/**
 * The search area `.a`: one municipality, or the union of several (Balneário Camboriú with Itapema).
 * One relation keeps the exact query it always had, so existing caches and fixtures stay valid.
 */
export const areaSet = (relation: number | readonly number[]): string =>
  typeof relation === "number" || relation.length === 1
    ? `area(id:${areaId(typeof relation === "number" ? relation : relation[0]!)})->.a;`
    : `(${relation.map((r) => `area(id:${areaId(r)});`).join("")})->.a;`;

/**
 * `extra`: destination-specific selectors, appended so the shared query (and its cache) stays the same.
 * `elements`: single OSM objects outside the municipality ("node(5494608421)"), e.g. the Corvo Branco cut on
 * the town border or the Rio do Rastro viewpoint for a day trip: brought one by one, never the whole town.
 */
export function buildPlacesQuery(relation: number | readonly number[], kind: CandidateKind, extra: readonly string[] = [], elements: readonly string[] = []): string {
  const body = [...SELECTORS[kind], ...extra].map((selector) => `${selector}(area.a);`).join("") + elements.map((e) => `${e};`).join("");
  return `[out:json][timeout:180];${areaSet(relation)}(${body});out center tags;`;
}

export function buildNeighborhoodsQuery(relation: number | readonly number[], adminLevel: number): string {
  return `[out:json][timeout:180];${areaSet(relation)}relation(area.a)["boundary"="administrative"]["admin_level"="${adminLevel}"];out geom;`;
}

/** Overpass answers 200 with a `remark` and partial data when a query times out or runs out of memory. */
export function isCompleteOverpassBody(body: string): boolean {
  try {
    const parsed = JSON.parse(body) as { elements?: unknown; remark?: string };
    return Array.isArray(parsed.elements) && !/runtime error/i.test(parsed.remark ?? "");
  } catch {
    return false;
  }
}

export async function runOverpass<T = OverpassResponse>(fetcher: Fetcher, query: string) {
  return fetchJson<T>(fetcher, OVERPASS_URL, {
    method: "POST",
    body: new URLSearchParams({ data: query }).toString(),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    accept: isCompleteOverpassBody,
  });
}

const refOf = (element: OverpassElement) => `${element.type}/${element.id}`;

/** Sorts refs by type then numeric id, so the "primary" object is deterministic. */
export function compareRefs(a: string, b: string): number {
  const order = { node: 0, way: 1, relation: 2 } as const;
  const [ta, ia] = a.split("/") as [keyof typeof order, string];
  const [tb, ib] = b.split("/") as [keyof typeof order, string];
  return order[ta] - order[tb] || Number(ia) - Number(ib);
}

export function pickTags(tags: Record<string, string>): Record<string, string> {
  const picked: Record<string, string> = {};
  for (const key of KEPT_TAGS) {
    const value = tags[key];
    if (value !== undefined && value.trim() !== "") picked[key] = value.trim();
  }
  return picked;
}

export function parsePlaces(kind: CandidateKind, response: OverpassResponse): RawPlace[] {
  const places: RawPlace[] = [];
  for (const element of response.elements) {
    const name = element.tags?.name?.trim();
    const lat = element.lat ?? element.center?.lat;
    const lng = element.lon ?? element.center?.lon;
    if (!name || lat === undefined || lng === undefined) continue;
    places.push({ kind, name, refs: [refOf(element)], lat, lng, tags: pickTags(element.tags ?? {}) });
  }
  places.sort((a, b) => compareRefs(a.refs[0]!, b.refs[0]!));
  return MERGEABLE_KINDS.has(kind) ? mergeSameName(places) : places;
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

const normalizeName = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** A locality node standing in for a feature (e.g. "Praia Mole" as place=neighbourhood). */
const isFallback = (place: RawPlace) => place.tags.place !== undefined;

/**
 * Merges pieces with the same name that are close to each other (a beach split in several ways,
 * a trail split in segments, a beach that is also a locality node). The primary is the lowest
 * ref among the real features (fallback locality nodes only win when alone); the position is the
 * mean of the real features; tags from the primary win.
 */
export function mergeSameName(places: RawPlace[]): RawPlace[] {
  const groups: { key: string; members: RawPlace[] }[] = [];
  for (const place of places) {
    const key = normalizeName(place.name);
    const group = groups.find((g) => g.key === key && g.members.some((m) => haversineKm(m, place) <= MERGE_DISTANCE_KM));
    if (group) group.members.push(place);
    else groups.push({ key, members: [place] });
  }
  return groups.map(({ members }) => {
    if (members.length === 1) return members[0]!;
    const real = members.filter((m) => !isFallback(m));
    const positioned = real.length ? real : members;
    const primary = positioned[0]!;
    const tags = { ...Object.assign({}, ...members.filter((m) => m !== primary).map((m) => m.tags)), ...primary.tags };
    if (real.length) delete tags.place;
    const others = members.filter((m) => m !== primary).flatMap((m) => m.refs).sort(compareRefs);
    return {
      ...primary,
      refs: [...primary.refs, ...others],
      lat: positioned.reduce((sum, m) => sum + m.lat, 0) / positioned.length,
      lng: positioned.reduce((sum, m) => sum + m.lng, 0) / positioned.length,
      tags,
    };
  });
}

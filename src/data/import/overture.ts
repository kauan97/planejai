/**
 * Overture Maps Places → restaurants, bars and lodging OSM does not have (Floripa: OSM ~500
 * restaurants, Overture ~2,100 with confidence ≥ 0.7). Pure functions here; the query runs in
 * overture-run.ts (DuckDB over the public GeoParquet, cached in .cache/overture/).
 *
 * Rules: only open places (or unknown status) with confidence ≥ MIN_CONFIDENCE; a place already in
 * OSM (same name, close by) is dropped (OSM stays the source); slugs share ids.json with OSM
 * ("overture:<id>" refs), so a URL never changes and never collides.
 */
import type { Destination } from "../destinations";
import type { OverturePlace } from "../schemas";
import { haversine } from "./origins";
import { assignSlugs, slugify } from "./slugs";

/** Decided 30/11/2026: 0.7 (fewer closed or miscategorized places); 0.5 adds ~30% with more noise. */
export const MIN_CONFIDENCE = 0.7;
/** Same name this close to an OSM place = the same place. */
export const DUPLICATE_KM = 0.15;

/** Overture basic_category → our kind. Airbnb-like rentals (private_lodging) count as lodging. */
export const CATEGORY_KIND: Record<string, OverturePlace["kind"]> = {
  restaurant: "restaurant", casual_eatery: "restaurant", cafe: "restaurant", coffee_shop: "restaurant", fast_food_restaurant: "restaurant",
  smoothie_juice_bar: "restaurant", food_truck_stand: "restaurant", food_court: "restaurant",
  bar: "bar", brewery: "bar", nightlife_venue: "bar", winery: "bar",
  hotel: "lodging", lodging: "lodging", private_lodging: "lodging", bed_and_breakfast: "lodging", inn: "lodging", resort: "lodging", campground: "lodging",
};

/** A row as the query returns it (overture-run.ts). */
export type OvertureRow = {
  id: string;
  name: string | null;
  category: string | null;
  confidence: number;
  status: string | null;
  lat: number;
  lng: number;
  locality: string | null;
  website: string | null;
  phone: string | null;
};

export type KnownPlace = { name: string; geo: { lat: number; lng: number } };

/** Overture files some chocolate shops as eateries: not a meal stop. */
const NOT_A_MEAL = /^(cacau show|kopenhagen|brasil cacau|lindt|chocolates? )/i;
/** Ref used in overture-ids.json (shaped like an OSM ref, so the slug fallback gets a short suffix). */
export const overtureRef = (id: string) => `overture/${id.slice(0, 12)}`;

export const norm = (s: string) => slugify(s).replace(/-/g, " ");
/** "Restaurante Ponto Chic" vs "Ponto Chic": one name inside the other counts as the same. */
export const sameName = (a: string, b: string) => {
  const x = norm(a);
  const y = norm(b);
  return x === y || (Math.min(x.length, y.length) >= 5 && (x.includes(y) || y.includes(x)));
};

/** Region of a point: the destination region with the nearest center (neighbor towns fall on the closest). */
export function regionOf(dest: Pick<Destination, "regions">, geo: { lat: number; lng: number }): string {
  let best = "";
  let bestKm = Infinity;
  for (const [id, r] of Object.entries(dest.regions)) {
    const km = haversine(geo, r.center);
    if (km < bestKm) [best, bestKm] = [id, km];
  }
  return best;
}

/** Keeps the useful rows: our kinds, open, confident, named, not already in OSM. */
export function selectRows(rows: OvertureRow[], known: KnownPlace[], towns: readonly string[], minConfidence = MIN_CONFIDENCE): (OvertureRow & { kind: OverturePlace["kind"] })[] {
  const out: (OvertureRow & { kind: OverturePlace["kind"] })[] = [];
  const allowed = new Set(towns.map(norm));
  for (const raw of rows) {
    // The box also catches other towns (Biguaçu north of Florianópolis): keep only the agreed ones.
    const town = raw.locality ? towns.find((t) => norm(t) === norm(raw.locality!)) : undefined;
    if (raw.locality && !allowed.has(norm(raw.locality))) continue;
    const r = { ...raw, locality: town ?? raw.locality };
    const kind = r.category ? CATEGORY_KIND[r.category] : undefined;
    const name = r.name?.trim();
    if (!kind || !name || r.confidence < minConfidence) continue;
    if (kind === "restaurant" && NOT_A_MEAL.test(name)) continue;
    if (r.status && r.status !== "open") continue;
    if (known.some((k) => sameName(k.name, name) && haversine(k.geo, r) <= DUPLICATE_KM)) continue;
    // Overture sometimes lists the same place twice (two sources): keep the most confident.
    if (out.some((o) => sameName(o.name!, name) && haversine(o, r) <= DUPLICATE_KM)) continue;
    out.push({ ...r, name, kind });
  }
  return out;
}

const round = (n: number, d = 5) => Math.round(n * 10 ** d) / 10 ** d;

/** Rows → places with stable slugs (ids.json shared with OSM; returns the updated map). */
export function buildOverturePlaces(
  dest: Pick<Destination, "regions">,
  rows: (OvertureRow & { kind: OverturePlace["kind"] })[],
  ids: Record<string, string>,
  reserved: readonly string[] = [],
): { places: OverturePlace[]; ids: Record<string, string> } {
  const sorted = [...rows].sort((a, b) => b.confidence - a.confidence || a.id.localeCompare(b.id));
  const { slugs, map } = assignSlugs(
    sorted.map((r) => ({ refs: [overtureRef(r.id)], name: r.name!, qualifier: r.locality })),
    ids,
    reserved,
  );
  const places = sorted.map((r, i): OverturePlace => {
    const geo = { lat: round(r.lat), lng: round(r.lng) };
    return {
      id: slugs[i]!,
      overture_id: r.id,
      kind: r.kind,
      name: r.name!,
      geo,
      region: regionOf(dest, geo),
      locality: r.locality,
      category: r.category!,
      confidence: Math.round(r.confidence * 100) / 100,
      website: r.website,
      phone: r.phone,
    };
  });
  return { places: places.sort((a, b) => a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id)), ids: map };
}

// ---------------------------------------------------------------------------
// Lodging examples for "Onde ficar" (data plan, step 1, 04/12/2026)
// ---------------------------------------------------------------------------

/** High bar for an example the traveler sees without searching. */
export const LODGING_EXAMPLE_MIN_CONFIDENCE = 0.9;

/**
 * The lodging type an Overture place's own name states ("Pousada X", "Hostel Y", "Camping Z"), as the
 * OSM tourism value the engine already ranks; null when the name does not say it. Overture's category
 * alone files nursing homes and travel agencies as lodging, and private rentals carry listing titles,
 * so the name is the evidence. Apart-hotels count as hotels; nothing here is ever luxo (the engine
 * keeps luxo to OSM hotels).
 */
export function lodgingTypeFromName(name: string, category: string): string | null {
  if (category === "private_lodging") return null;
  const n = norm(name);
  if (/\b(repouso|geriatric[oa]|clinica|imobiliaria|corretor|turismo|condominio|residencial)\b/.test(n)) return null;
  if (/\b(hostel|albergue)\b/.test(n)) return "hostel";
  if (/\bcamping\b/.test(n)) return "camp_site";
  if (/\b(pousada|inn|guest ?house|bed and breakfast)\b/.test(n)) return "guest_house";
  if (/\b(cabanas?|chales?|chalets?)\b/.test(n)) return "chalet";
  if (/\b(hotel|resort)\b/.test(n)) return "hotel";
  return null;
}

/** Overture lodging promoted to examples: confident, with a type its name states. */
export function lodgingExamples(places: OverturePlace[]): (OverturePlace & { tourism: string })[] {
  return places.flatMap((p) => {
    if (p.kind !== "lodging" || p.confidence < LODGING_EXAMPLE_MIN_CONFIDENCE) return [];
    const tourism = lodgingTypeFromName(p.name, p.category);
    return tourism ? [{ ...p, tourism }] : [];
  });
}

// ---------------------------------------------------------------------------
// Restaurants and bars the engine may pick (data plan, 04/12/2026): two sources
// ---------------------------------------------------------------------------

/** Overture confidence for a meal or bar the engine picks by itself (with a Foursquare twin, open and recent). */
export const MEAL_MIN_CONFIDENCE = 0.8;
/** Ice cream, açaí, bakeries and sweet shops: filed as eateries, never a lunch or a dinner (04/12/2026: "Mio Sorvete" as dinner). */
const SWEETS = /\b(sorvet\w*|gelat\w*|acai|doceria|doces|confeitaria|padaria|panificadora|chocolat\w*|brigadeir\w*|emporio|mercado|cacau)\b/;
/** Overture category → OSM amenity the engine reads. Wineries (shops, in Floripa), food trucks and juice bars stay search-only. */
const MEAL_AMENITY: Record<string, string> = {
  restaurant: "restaurant", casual_eatery: "restaurant", cafe: "cafe", coffee_shop: "cafe", fast_food_restaurant: "fast_food",
  bar: "bar", brewery: "bar", nightlife_venue: "bar",
};

export function promotedMeals(places: OverturePlace[], confirmed: Set<string>): (OverturePlace & { kind: "restaurant" | "bar"; amenity: string })[] {
  return places.flatMap((p) => {
    const amenity = MEAL_AMENITY[p.category];
    if ((p.kind !== "restaurant" && p.kind !== "bar") || !amenity || p.confidence < MEAL_MIN_CONFIDENCE || !confirmed.has(p.id)) return [];
    if (!/^[\p{Lu}\d]/u.test(p.name.trim()) || NOT_A_MEAL.test(p.name) || SWEETS.test(norm(p.name))) return [];
    return [{ ...p, kind: p.kind, amenity }];
  });
}

/** Words that say the kind of house, not which one it is. */
const GENERIC_WORDS = new Set("restaurante ristorante cafe cafeteria bar bistro pizzaria lanchonete churrascaria choperia cervejaria gastrobar grill lanches pub confeitaria padaria cozinha hospedagem pousada hotel de da do das dos the and e a o as os s".split(" "));
const ownWords = (name: string) => new Set(norm(name).split(/[^a-z0-9]+/).filter((w) => w && !GENERIC_WORDS.has(w)));
const TWIN_KM = 0.06;

/**
 * The same house in OSM and in Overture under slightly different names ("Nave Mãe Pizzaria" and "Pizzaria Nave Mãe",
 * 5 m apart): the import only matches equal names, so both reached the engine and could come in one trip (12/12/2026).
 * Same kind only: a bar that also serves dinner keeps its Overture restaurant entry.
 */
export function isTwin(a: { name: string; kind: string; geo: { lat: number; lng: number } }, b: { name: string; kind: string; geo: { lat: number; lng: number } }): boolean {
  if (a.kind !== b.kind || haversine(a.geo, b.geo) > TWIN_KM) return false;
  const [x, y] = [ownWords(a.name), ownWords(b.name)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared >= 2 || (shared > 0 && shared === Math.min(x.size, y.size));
}

/**
 * What the engine and the screens read at request time, per destination: built from the reviewed
 * data (candidates, drafts, photos) and written to src/prototype/runtime/<id>.json.
 *   npm run data:runtime
 *
 * Why: every request on Workers used to load the three destinations whole, review notes,
 * sources and unused OSM tags included (~1 MB for Floripa alone), and paid for it in CPU at every
 * cold start. The runtime file keeps only shown places (presentable, not skipped by a draft or the
 * travel-critic), the tags the code reads, the drafts' editorial fields and the reviewed photos.
 * A test fails when a runtime file is older than the data it comes from.
 */
import { cuisineFromName } from "./cuisine-name";
import { type PreviewPhotoOverride } from "./preview-photos";
import { z } from "zod";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import type { Destination } from "../data/destinations";
import { AirportRoutesFile, AirportsFile, BorderRoutesFile, BORDER_ROUTES_FILE, BorderNoticesFile, BORDER_NOTICES_FILE, DeonibusFile, OriginsFile, OvertureFile, OVERTURE_FILE, FoursquareFile, FOURSQUARE_FILE, ClosedOverridesFile, CLOSED_OVERRIDES_FILE, OutsideTownFile, OUTSIDE_TOWN_FILE, BeachStructureFile, BEACH_STRUCTURE_FILE, SpanishFile, SPANISH_FILE, EXPERIENCES_FILE, TOURS_FILE, ToursFile, ExperiencesFile, CURATED_CUISINE_FILE, CuratedCuisineFile, REPUTATION_FILE, ReputationFile, BUSINESS_INFO_FILE, BusinessInfoFile, MEAL_PRICES_FILE, MealPriceFile, PICKS_FILE, PicksFile, pickKind, OWNER_OFFERS, DEAD_SITES_FILE, DeadSitesFile, Candidate, ClimateMonth, NeighborhoodCandidate, Photo, PlaceDraft, type Ticket, StockPhotos, CANDIDATES_DIR, DRAFTS_DIR, NEIGHBORHOOD_CANDIDATES_FILE } from "../data/schemas";
import { isPresentable } from "./quality";
import { isTwin, lodgingExamples, promotedMeals, regionOf } from "../data/import/overture";
import { haversine } from "../data/import/origins";
import { emptyBusTable, originShardKey, packBuses, unpackBuses, UF_BY_PREFIX, type OriginIndex, type OriginShard } from "./origins";

/** OSM tags read by engine.ts and the screens. Add a key here when new code reads it. */
/** `roteirosc:experience` is ours, not OSM: "colonial_cafe" | "brewery_visit" | "brewery" | "nightclub" | "winery_visit" (experiences.json); `roteirosc:cuisine` = "name" when `cuisine` came from the name (cuisine-name.ts), "curated" when from cuisine-curated.json, whose reason is `roteirosc:why`; `roteirosc:hours` when the hours come from HOURS_OVERRIDES, not OSM. */
export const RUNTIME_TAGS = [
  "amenity",
  "contact:instagram",
  "contact:website",
  "roteirosc:experience",
  "roteirosc:months",
  "roteirosc:tour",
  "roteirosc:book",
  "roteirosc:tickets",
  "roteirosc:height",
  "roteirosc:group",
  "roteirosc:from",
  "roteirosc:covers",
  "roteirosc:owner",
  "roteirosc:price",
  "roteirosc:sunset",
  "roteirosc:lifeguard",
  "roteirosc:rep",
  "roteirosc:cuisine",
  "roteirosc:why",
  "roteirosc:hours",
  "cuisine",
  "diet:vegan",
  "diet:vegetarian",
  "fee",
  "historic",
  "internet_access",
  "leisure",
  "natural",
  "opening_hours",
  "rooms",
  "capacity",
  "sport",
  "stars",
  "tourism",
  "waterway",
  "website",
  "wikipedia",
] as const;

export const RuntimePlace = Candidate.pick({ id: true, kind: true, name: true, geo: true, neighborhood: true, region: true }).extend({
  tags: z.partialRecord(z.enum(RUNTIME_TAGS), z.string()),
  /** Only whether there is a Wikidata item and an image: the engine uses them as "classic" signals. */
  wikidata: z.object({ id: z.string(), has_image: z.boolean() }).nullable(),
  /** "overture": from Overture Maps (lodging example; restaurant/bar confirmed by Foursquare); "owner": a pick from
   * "Cadastre seu negócio", placed on its OSM street; absent: OSM. */
  source: z.enum(["overture", "foursquare", "owner"]).optional(),
});
export type RuntimePlace = z.infer<typeof RuntimePlace>;

/** Unknown constraints (null, most of them) are left out; only the first reason is shown. */
export const RuntimeDraft = PlaceDraft.pick({
  id: true,
  affinity: true,
  categories: true,
  duration_minutes: true,
  best_slots: true,
  weather: true,
  why_templates: true,
  description: true,
}).extend({ constraints: PlaceDraft.shape.constraints.partial() });
export type RuntimeDraft = z.infer<typeof RuntimeDraft>;

export const RuntimePhoto = Photo.pick({ url: true, width: true, height: true, page_url: true, author: true, license: true, license_url: true }).extend({
  /** "unsplash" for a curated stock photo (hotlinked, sized with &w=); absent for Wikimedia Commons. */
  source: z.literal("unsplash").optional(),
  author_url: z.string().url().optional(),
  /** Commons photo served from our own domain: "/fotos/<dir>/<key>", files "<local>-<width>.webp" (photos-local.ts). */
  local: z.string().optional(),
});
export type RuntimePhoto = z.infer<typeof RuntimePhoto>;

/** A registered lodging's card (an owner pick): the place itself stays in `places.lodging`. */
export const RuntimeStay = z.object({
  id: z.string(),
  kind: z.enum(["inn", "rental"]),
  offers: z.array(z.enum(OWNER_OFFERS)),
  whatsapp: z.string().optional(),
  listing: z.string().optional(),
  photo: z.object({ src: z.string(), width: z.number(), height: z.number(), alt: z.string() }).optional(),
  cadastur: z.boolean().optional(),
});
export type RuntimeStay = z.infer<typeof RuntimeStay>;

export const RuntimeData = z.object({
  places: z.record(Candidate.shape.kind, z.array(RuntimePlace)),
  neighborhoods: z.array(NeighborhoodCandidate.pick({ id: true, name: true, region: true, geo: true })),
  climate: z.array(ClimateMonth),
  photos: z.record(z.string(), RuntimePhoto),
  drafts: z.array(RuntimeDraft),
  /**
   * Ice cream, gelato and açaí with two sources (Overture + an open Foursquare twin, or a page we read): the summer
   * "sorvete por perto" tip and, since 13/12/2026, the afternoon treat "Trocar" offers. Never a meal.
   * [id, name, lat, lng, region, neighborhood, cuisine, why]
   */
  sweets: z.array(z.tuple([z.string(), z.string(), z.number(), z.number(), z.string().nullable(), z.string().nullable(), z.enum(["ice_cream", "acai", "coffee_shop"]), z.string().nullable()])).default([]),
  /** The card of a registered lodging (docs/desenho-hospedagem-cadastrada.md): what picks.json says of its owner. */
  stays: z.array(RuntimeStay).default([]),
});
export type RuntimeData = z.infer<typeof RuntimeData>;

const SWEET_SHOP = /sorvet|gelat|a[cç]a[ií]|picol/i;
/** A snack bar that also sells açaí is not an ice cream stop ("Caldo de cana, pastel e açaí"). */
const NOT_SWEET_SHOP = /pastel|caldo|lanch|restaurante|pizz|hamb[uú]rg|burger|espeto|bar\b/i;

/** "Morro do Parapente - Urubici/SC" → "Morro do Parapente": the city is already on screen. */
const NOT_OWN_SITE = /(^|\.)(tripadvisor\.[a-z.]+|ifood\.com\.br|99app\.com|rappi\.com\.br|maps\.app\.goo\.gl)$/i;
/** The house's own page without tracking codes; null when the link is somebody else's page about it. */
export function ownSite(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return raw; // "www.x.com.br": the screens already deal with it
  }
  if (NOT_OWN_SITE.test(url.hostname)) return null;
  const tracked = [...url.searchParams.keys()].filter((k) => /^(fbclid|gclid|igshid|utm_.*)$/i.test(k));
  if (!tracked.length) return raw;
  for (const k of tracked) url.searchParams.delete(k);
  return url.toString();
}
export const cleanName = (name: string) => name.replace(/\bCosta o do\b/, "Costão do").replace(/\s*[-–|]\s*[^-–|]*\/\s*SC\s*$/i, "").trim() || name;

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
const byId = <T extends { id: string }>(list: T[]) => [...list].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/**
 * Local copies of the Commons photos (02/12/2026): hotlinked thumbnails set third-party cookies
 * (Lighthouse "Best practices") and cost an extra connection on the LCP. The key carries a hash of the
 * Commons URL, so a new photo for a place gets a new file name (cached forever under /fotos).
 */
export const LOCAL_PHOTO_DIR = "fotos";
/**
 * 640 and 760 (06/12/2026, Lighthouse "properly size images"): a 412 px phone at 1.75x needs ~720 px for a
 * full-width photo and ~520 px for a slider card; with only 500/960 it fetched 960. Commons does not serve
 * those widths, so photos-local.ts resizes them from the next Commons width.
 */
export const LOCAL_PHOTO_WIDTHS = [500, 640, 760, 960, 1280] as const;
export const localPhotoBase = (dataDir: string, id: string, url: string) =>
  `/${LOCAL_PHOTO_DIR}/${basename(dataDir)}/${id}-${createHash("sha1").update(url).digest("hex").slice(0, 8)}`;
/** Widths a photo is stored at: never above the original (Commons refuses to upscale), at least the smallest. */
export const localWidths = (originalWidth: number) => LOCAL_PHOTO_WIDTHS.filter((w, i) => i === 0 || w <= originalWidth);

/**
 * Viewpoints inside a paid park whose OSM point has no `fee` (travel-critic, 06/12/2026): they take the park's
 * own `fee=yes`, so they never read "Gratuito". Hand-picked by data dir; the park has to carry fee=yes in OSM.
 * Urubici: the Passarela de Vidro ("Mirante 1" and "Mirante 2" in OSM) is inside Parque Altos do Corvo Branco.
 */
const INSIDE_PAID_PARK: Record<string, Record<string, string>> = {
  urubici: { "mirante-da-passarela-de-vidro": "parque-altos-corvo-branco", "mirante-2": "parque-altos-corvo-branco" },
};

export function buildRuntime(destination: Pick<Destination, "dataDir">): RuntimeData {
  const dir = destination.dataDir;
  const draftsDir = join(dir, DRAFTS_DIR);
  const drafts = new Map<string, PlaceDraft>();
  if (existsSync(draftsDir)) {
    for (const file of readdirSync(draftsDir).filter((f) => f.endsWith(".json")).sort()) {
      for (const d of PlaceDraft.array().parse(readJson(join(draftsDir, file)))) drafts.set(d.id, d);
    }
  }

  const places: Record<string, RuntimePlace[]> = {};
  const shownIds = new Set<string>();
  /** Every candidate read, kept for the curated experiences a name or draft rule would otherwise leave out. */
  const allCandidates = new Map<string, Candidate>();
  for (const kind of Candidate.shape.kind.options) {
    const path = join(dir, CANDIDATES_DIR, `${kind}.json`);
    const list = existsSync(path) ? Candidate.array().parse(readJson(path)) : [];
    for (const c of list) allCandidates.set(c.id, c);
    // Lodging, car rentals and hubs are shown as context, not picked by name quality.
    const keepAll = kind === "car_rental" || kind === "transit_hub";
    places[kind] = byId(
      list
        .filter((p) => keepAll || (isPresentable(p) && !drafts.get(p.id)?.skip))
        .map((p): RuntimePlace => {
          shownIds.add(p.id);
          const draft = drafts.get(p.id);
          const tags = Object.fromEntries(RUNTIME_TAGS.flatMap((k) => (p.tags[k] !== undefined ? [[k, p.tags[k]]] : [])));
          return {
            id: p.id,
            kind: p.kind,
            name: draft ? draft.display_name : keepAll ? p.name : cleanName(p.name),
            geo: p.geo,
            neighborhood: p.neighborhood,
            region: p.region,
            tags,
            wikidata: p.wikidata ? { id: p.wikidata.id, has_image: p.wikidata.image !== null } : null,
          };
        }),
    );
  }

  for (const [id, parkId] of Object.entries(INSIDE_PAID_PARK[basename(dir)] ?? {})) {
    const place = places.attraction?.find((p) => p.id === id);
    const park = places.attraction?.find((p) => p.id === parkId);
    if (place && park?.tags.fee === "yes" && place.tags.fee === undefined) place.tags = { ...place.tags, fee: "yes" };
  }

  const neighborhoods = (readJson(join(dir, CANDIDATES_DIR, NEIGHBORHOOD_CANDIDATES_FILE)) as NeighborhoodCandidate[]).map(({ id, name, region, geo }) => ({ id, name, region, geo }));

  // Overture lodging as "Onde ficar" examples (04/12/2026): after OSM in the engine's ranking, never luxo.
  // The neighborhood is the closest center in the same region, when it is near enough to call it that.
  const extra = overtureLodging(dir, neighborhoods);
  if (extra.length) places.lodging = byId([...(places.lodging ?? []), ...extra.filter((p) => isPresentable({ ...p } as unknown as Candidate))]);
  // Restaurants and bars from Overture that Foursquare confirms (data plan, 04/12/2026): the engine may pick them.
  // Same name rules as OSM (no university canteens, no descriptions as names).
  const presentable = (p: RuntimePlace) => isPresentable({ ...p, tags: p.tags } as unknown as Candidate);
  // One that OSM already has under another spelling stays search-only (old links that pin it keep working).
  const osmMeals = [...allCandidates.values()].filter((c) => c.kind === "restaurant" || c.kind === "bar");
  const isRepeated = (p: { name: string; kind: string; geo: RuntimePlace["geo"] }) => osmMeals.some((c) => isTwin(c, p));
  for (const p of overtureMeals(dir, neighborhoods).filter((p) => presentable(p) && !isRepeated(p))) places[p.kind] = byId([...(places[p.kind] ?? []), p]);
  // Houses we checked by hand that only one open source lists (picks.json, 14/12/2026).
  for (const p of pickedPlaces(dir, neighborhoods)) {
    // One that was already promoted changes kind here: Overture files the Zeca Bar e Restaurante, a lunch place, as a bar.
    for (const kind of Object.keys(places)) places[kind] = places[kind]!.filter((q) => q.id !== p.id);
    shownIds.add(p.id);
    places[p.kind] = byId([...(places[p.kind] ?? []), p]);
  }
  // Breweries and colonial cafés (experiences.json, hand-checked): tagged for the engine. One left out by the
  // name rules, or only in Overture, joins the runtime: a person checked it on the web.
  const expPath = join(dir, EXPERIENCES_FILE);
  if (existsSync(expPath)) {
    const overture = existsSync(join(dir, OVERTURE_FILE)) ? OvertureFile.parse(readJson(join(dir, OVERTURE_FILE))).places : [];
    for (const e of ExperiencesFile.parse(readJson(expPath)).items) {
      const tag = experienceTag(e);
      if (!tag) continue; // a winery without a visit is a shop: nothing to do there
      const months = e.months ? { "roteirosc:months": e.months.join(",") } : {};
      const kindNow = Object.keys(places).find((k) => places[k]!.some((p) => p.id === e.id));
      if (kindNow) {
        places[kindNow] = places[kindNow]!.map((p) => (p.id === e.id ? { ...p, name: e.name, tags: { ...p.tags, "roteirosc:experience": tag, ...months } } : p));
        continue;
      }
      const kind = e.type === "colonial_cafe" ? "restaurant" : e.type === "winery" ? "attraction" : "bar";
      const amenity = e.type === "colonial_cafe" ? "cafe" : e.type === "nightclub" ? "nightclub" : e.type === "winery" ? "winery" : "bar";
      // A nightclub only in Foursquare's nightlife list (hand-checked on the web): region from the nearest neighborhood.
      const fsqFile = e.fsq_id ? foursquareOf(dir) : null;
      const club = fsqFile ? [...fsqFile.nightlife, ...fsqFile.search_only].find((n) => n.fsq_id === e.fsq_id) : undefined;
      if (club) {
        const near = neighborhoods.filter((n) => n.region).map((n) => ({ n, km: haversine(n.geo, club.geo) })).sort((a, b) => a.km - b.km)[0];
        const place: RuntimePlace = {
          id: e.id,
          kind: e.type === "winery" ? "attraction" : "bar",
          name: e.name,
          geo: club.geo,
          neighborhood: near && near.km <= NEIGHBORHOOD_KM ? near.n.id : null,
          region: near?.n.region ?? null,
          tags: { amenity, "roteirosc:experience": tag, ...("website" in club && club.website ? { website: club.website } : {}), ...months },
          wikidata: null,
          source: "foursquare",
        };
        shownIds.add(place.id);
        places[place.kind] = byId([...(places[place.kind] ?? []), place]);
        continue;
      }
      const c = allCandidates.get(e.id);
      const o = c ? null : overture.find((p) => p.id === e.id);
      if (!c && !o) continue; // validate.ts reports it
      const place: RuntimePlace = c
        ? {
            id: c.id,
            kind: c.kind === "attraction" ? "attraction" : kind,
            name: e.name,
            geo: c.geo,
            neighborhood: c.neighborhood,
            region: c.region,
            tags: { ...Object.fromEntries(RUNTIME_TAGS.flatMap((k) => (c.tags[k] !== undefined ? [[k, c.tags[k]]] : []))), "roteirosc:experience": tag, ...months },
            wikidata: c.wikidata ? { id: c.wikidata.id, has_image: c.wikidata.image !== null } : null,
          }
        : {
            id: o!.id,
            kind,
            name: e.name,
            geo: o!.geo,
            neighborhood: nearestNeighborhood(neighborhoods, o!.region, o!.geo),
            region: o!.region,
            tags: { amenity, "roteirosc:experience": tag, ...(o!.website ? { website: o!.website } : {}), ...months },
            wikidata: null,
            source: "overture",
          };
      shownIds.add(place.id);
      places[place.kind] = byId([...(places[place.kind] ?? []), place]);
    }
  }
  // Paid programs (tours.json): new places where each one starts, plus the kind and the booking page of places we have.
  const toursPath = join(dir, TOURS_FILE);
  const tours = existsSync(toursPath) ? ToursFile.parse(readJson(toursPath)) : null;
  const programs = (tours?.programs ?? []).map((p): RuntimePlace => {
    const near = neighborhoods.filter((n) => n.region).map((n) => ({ n, km: haversine(n.geo, p.geo) })).sort((a, b) => a.km - b.km)[0];
    shownIds.add(p.id);
    return {
      id: p.id,
      kind: "attraction",
      name: p.name,
      geo: p.geo,
      neighborhood: near && near.km <= NEIGHBORHOOD_KM ? near.n.id : null,
      region: near?.n.region ?? null,
      tags: {
        "roteirosc:experience": "tour",
        "roteirosc:tour": p.type,
        "roteirosc:rep": "ok",
        ...(p.book ? { "roteirosc:book": p.book } : {}),
        ...ticketTag(p.ticket),
        ...(p.months ? { "roteirosc:months": p.months.join(",") } : {}),
        ...(p.max_group ? { "roteirosc:group": String(p.max_group) } : {}),
        ...(p.first_departure ? { "roteirosc:from": p.first_departure } : {}),
        ...(p.covers ? { "roteirosc:covers": p.covers.join(",") } : {}),
        ...(p.min_height_cm ? { "roteirosc:height": (p.min_height_cm / 100).toFixed(2).replace(".", ",") } : {}),
        ...(p.website ? { website: p.website } : {}),
        ...(p.hours ? { opening_hours: p.hours } : {}),
      },
      wikidata: null,
    };
  });
  if (programs.length) places.attraction = byId([...(places.attraction ?? []), ...programs]);
  const tourLinks = new Map((tours?.links ?? []).map((l) => [l.id, l]));
  if (tourLinks.size)
    places.attraction = (places.attraction ?? []).map((p) => {
      const l = tourLinks.get(p.id);
      return l ? { ...p, tags: { ...p.tags, ...(l.type ? { "roteirosc:tour": l.type } : {}), ...(l.book ? { "roteirosc:book": l.book } : {}), ...ticketTag(l.ticket) } } : p;
    });
  // Places Foursquare lists as closed (and nowhere open) leave the runtime.
  const closed = closedIds(dir);
  if (closed.size) for (const kind of Object.keys(places)) places[kind] = places[kind]!.filter((p) => !closed.has(p.id));
  // Across the municipal line (outside-town.json): no neighborhood of our town, so the label reads "perto de <bairro>".
  const outsideTown = new Set(existsSync(join(dir, OUTSIDE_TOWN_FILE)) ? OutsideTownFile.parse(readJson(join(dir, OUTSIDE_TOWN_FILE))).map((o) => o.id) : []);
  if (outsideTown.size) for (const kind of Object.keys(places)) places[kind] = places[kind]!.map((p) => (outsideTown.has(p.id) ? { ...p, neighborhood: null } : p));
  // Lifeguard posts of one season (beach-structure.json): "2026/27|2026-12-17|2027-02-14"; the engine uses it only inside the dates.
  const lifeguard = existsSync(join(dir, BEACH_STRUCTURE_FILE)) ? BeachStructureFile.parse(readJson(join(dir, BEACH_STRUCTURE_FILE))).lifeguard : null;
  if (lifeguard?.praias.length) {
    const ids = new Set(lifeguard.praias.map((b) => b.id));
    const tag = `${lifeguard.temporada}|${lifeguard.desde}|${lifeguard.ate}`;
    places.beach = (places.beach ?? []).map((p) => (ids.has(p.id) ? { ...p, tags: { ...p.tags, "roteirosc:lifeguard": tag } } : p));
  }
  // Hours we checked on the web when OSM has none (the engine's open() then keeps the place off the wrong days).
  const hours = HOURS_OVERRIDES[dir.split("/").pop() ?? ""] ?? {};
  for (const kind of Object.keys(places)) places[kind] = places[kind]!.map((p) => (hours[p.id] ? { ...p, tags: { ...p.tags, opening_hours: hours[p.id]!, "roteirosc:hours": "guides" } } : p));
  const sunsetSpots = new Set(SUNSET_SPOTS[dir.split("/").pop() ?? ""] ?? []);
  if (sunsetSpots.size) for (const kind of ["attraction", "beach"]) places[kind] = (places[kind] ?? []).map((p) => (sunsetSpots.has(p.id) ? { ...p, tags: { ...p.tags, "roteirosc:sunset": "yes" } } : p));
  const photosPath = join(dir, "photos.json");
  const allPhotos = existsSync(photosPath) ? z.record(z.string(), Photo).parse(readJson(photosPath)) : {};
  // Only photos a person reviewed, or with a Commons quality mark: automatic picks showed streets and strangers.
  const photos = Object.fromEntries(
    Object.entries(allPhotos)
      .filter(([id, p]) => shownIds.has(id) && (p.reviewed || p.quality !== null))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([id, { url, width, height, page_url, author, license, license_url }]) => [id, { url, width, height, page_url, author, license, license_url }]),
  ) as Record<string, RuntimePhoto>;
  // Curated stock photos (Unsplash) win over Commons: chosen and checked by agents for the guides.
  const stockPath = join(dir, "photos-stock.json");
  const stock = existsSync(stockPath) ? StockPhotos.parse(readJson(stockPath)) : {};
  for (const [id, p] of Object.entries(stock)) {
    if (!shownIds.has(id)) continue;
    photos[id] = { url: p.url, width: p.width, height: p.height, page_url: p.page_url, author: p.author, author_url: p.author_url, license: "Unsplash", license_url: "https://unsplash.com/license", source: "unsplash" };
  }
  // Commons photos already copied to public/fotos (npm run data:photos:local): served from our domain, as WebP.
  for (const [id, p] of Object.entries(photos)) {
    if (p.source === "unsplash") continue;
    const local = localPhotoBase(destination.dataDir, id, p.url);
    if (existsSync(join("public", `${local}-${LOCAL_PHOTO_WIDTHS[0]}.webp`))) photos[id] = { ...p, local };
  }
  const sortedPhotos = Object.fromEntries(Object.entries(photos).sort(([a], [b]) => (a < b ? -1 : 1)));

  // Kind of food from the name when no source tags it (cuisine-name.ts, 10/12/2026), marked as such.
  // Before it, what a page we read says (cuisine-curated.json, 13/12/2026); it wins over the OSM tag too.
  const curatedPath = join(dir, CURATED_CUISINE_FILE);
  const curated = new Map((existsSync(curatedPath) ? CuratedCuisineFile.parse(readJson(curatedPath)) : []).map((e) => [e.id, e]));
  places.restaurant = (places.restaurant ?? []).map((p) => {
    const known = curated.get(p.id);
    if (known) return { ...p, tags: { ...p.tags, cuisine: known.cuisine, "roteirosc:cuisine": "curated", ...(known.why ? { "roteirosc:why": known.why } : {}) } };
    if (p.tags.cuisine) return p;
    const cuisine = cuisineFromName(p.name);
    return cuisine ? { ...p, tags: { ...p.tags, cuisine, "roteirosc:cuisine": "name" } } : p;
  });

  // "Site" is the house's own page: never a delivery app, a review page or a map; tracking codes go out too.
  for (const kind of Object.keys(places))
    places[kind] = places[kind]!.map((p) => {
      const tags = { ...p.tags };
      for (const key of ["website", "contact:website"] as const) {
        const url = tags[key];
        if (url === undefined) continue;
        const own = ownSite(url);
        if (own) tags[key] = own;
        else delete tags[key];
      }
      return { ...p, tags };
    });

  // Our own check (reputation.json): only what changes the choice goes to the browser.
  const reputationPath = join(dir, REPUTATION_FILE);
  const checked = new Map((existsSync(reputationPath) ? ReputationFile.parse(readJson(reputationPath)) : []).filter((r) => r.status === "ok" || r.status === "avoid").map((r) => [r.id, r.status]));
  const deadPath = join(dir, DEAD_SITES_FILE);
  const dead = new Map((existsSync(deadPath) ? DeadSitesFile.parse(readJson(deadPath)).sites : []).map((d) => [d.id, d.url]));
  for (const kind of ["restaurant", "bar", "attraction", "lodging"])
    places[kind] = (places[kind] ?? []).map((p) => {
      const status = checked.get(p.id);
      const gone = dead.get(p.id);
      if (!status && !gone) return p;
      const tags = Object.fromEntries(Object.entries(p.tags).filter(([k, v]) => !((k === "website" || k === "contact:website") && gone !== undefined && (v === gone || v === ownSite(gone)))));
      return { ...p, tags: status ? { ...tags, "roteirosc:rep": status } : tags };
    });

  // "Cadastre seu negócio" (business-info.json): the seal, with the date the owner informed. Any kind of place.
  const ownerPath = join(dir, BUSINESS_INFO_FILE);
  const owners = new Map((existsSync(ownerPath) ? BusinessInfoFile.parse(readJson(ownerPath)) : []).map((o) => [o.id, o.informed_at]));
  if (owners.size)
    for (const kind of Object.keys(places))
      places[kind] = (places[kind] ?? []).map((p) => (owners.has(p.id) ? { ...p, tags: { ...p.tags, "roteirosc:owner": owners.get(p.id)! } } : p));

  // The house's own price (meal-prices.json): `min-max|basis|origin|date`. Expiry is checked on screen, never here, or
  // the generated file would change by itself with the calendar.
  const mealPath = join(dir, MEAL_PRICES_FILE);
  const mealPrices = new Map(
    (existsSync(mealPath) ? MealPriceFile.parse(readJson(mealPath)) : []).map((m) => [m.id, `${m.range.min}-${m.range.max}|${m.basis}|${m.sources.some((o) => o.type === "manual") ? "menu" : "owner"}|${m.measured_at}`]),
  );
  if (mealPrices.size)
    places.restaurant = (places.restaurant ?? []).map((p) => (mealPrices.has(p.id) ? { ...p, tags: { ...p.tags, "roteirosc:price": mealPrices.get(p.id)! } } : p));

  // "Name | What it serves | Where": only the name on screen (the cuisine was already read from the whole of it).
  for (const kind of ["restaurant", "bar"]) places[kind] = (places[kind] ?? []).map((p) => (p.name.includes(" | ") ? { ...p, name: p.name.split(" | ")[0]!.trim() || p.name } : p));

  // Sweets: Overture ice cream/gelato/açaí confirmed by Foursquare (two sources), never one closed.
  const confirmedSweets = new Set(Object.keys(foursquareOf(dir)?.overture_confirmed ?? {}));
  const gone = closedIds(dir);
  const ownMeals = new Set((places.restaurant ?? []).map((p) => p.id));
  const treatOf = (id: string): "ice_cream" | "coffee_shop" | null => {
    const cuisine = curated.get(id)?.cuisine;
    return cuisine === "ice_cream" || cuisine === "coffee_shop" ? cuisine : null;
  };
  const sweetsFile = join(dir, OVERTURE_FILE);
  const sweets: RuntimeData["sweets"] = existsSync(sweetsFile)
    ? OvertureFile.parse(readJson(sweetsFile))
        .places.filter((p) => !gone.has(p.id) && !ownMeals.has(p.id) && (treatOf(p.id) !== null || (SWEET_SHOP.test(p.name) && !NOT_SWEET_SHOP.test(p.name) && confirmedSweets.has(p.id))))
        .sort((a, b) => (a.id < b.id ? -1 : 1))
        .map((p) => [
          p.id,
          cleanName(p.name),
          Math.round(p.geo.lat * 1e5) / 1e5,
          Math.round(p.geo.lng * 1e5) / 1e5,
          p.region,
          nearestNeighborhood(neighborhoods, p.region, p.geo),
          treatOf(p.id) ?? (/sorvet|gelat|picol/i.test(p.name) ? "ice_cream" : "acai"),
          curated.get(p.id)?.why ?? null,
        ])
    : [];
  const stays: RuntimeStay[] = picksOf(dir)
    .flatMap((p) => (p.owner && (places.lodging ?? []).some((l) => l.id === p.id) ? [{ ...p.owner, id: p.id }] : []))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map(({ id, kind, offers, whatsapp, listing, photo, cadastur }) => ({ id, kind, offers, ...(whatsapp ? { whatsapp } : {}), ...(listing ? { listing } : {}), ...(photo ? { photo } : {}), ...(cadastur ? { cadastur: true } : {}) }));
  return {
    sweets,
    stays,
    places: places as RuntimeData["places"],
    neighborhoods: byId(neighborhoods),
    climate: ClimateMonth.array().parse(readJson(join(dir, "climate.json"))),
    photos: sortedPhotos,
    drafts: byId([
      ...(tours?.programs ?? []).map(tourDraft),
      ...[...drafts.values()]
        .filter((d) => shownIds.has(d.id))
        .map(({ id, affinity, categories, duration_minutes, best_slots, constraints, weather, why_templates, description }) => ({
          id,
          affinity,
          categories,
          duration_minutes,
          best_slots,
          constraints: Object.fromEntries(Object.entries(constraints).filter(([, v]) => v !== null)),
          weather,
          why_templates: why_templates.slice(0, 1),
          description,
        })),
    ]),
  };
}

/** The sellers of a ticket as one tag; the screen decides what is still valid (tickets.ts). The engine never reads it. */
const ticketTag = (t: Ticket | undefined): Record<string, string> => (t ? { "roteirosc:tickets": JSON.stringify(t.sellers) } : {});

/** The engine reads a program like any reviewed place: who it fits, when, for how long. */
const tourDraft = (p: ToursFile["programs"][number]): RuntimeData["drafts"][number] => ({
  id: p.id,
  affinity: p.type === "guided_tour" ? { culture: 0.9, heritage: 0.8 } : p.type === "boat" ? { nature: 0.7, photogenic: 0.7, kids: 0.8 } : { nature: 0.6, kids: 0.6, effort: 0.5 },
  categories: ["economico", "conforto", "luxo"],
  duration_minutes: { min: p.duration_minutes, typical: p.duration_minutes },
  best_slots: p.slots,
  constraints: {
    requires_daylight: true,
    ...(p.min_age !== null ? { min_kid_age: p.min_age } : {}),
    ...(p.wheelchair !== null ? { wheelchair: p.wheelchair } : {}),
    ...(p.pet !== null ? { pet: p.pet } : {}),
  },
  weather: { rain_ok: false, needs_calm_sea: p.type === "boat" ? true : null, bad_wind_from: [] },
  why_templates: [p.why],
  description: null,
});

const NEIGHBORHOOD_KM = 1.5;

function overtureLodging(dir: string, neighborhoods: { id: string; region: string | null; geo: { lat: number; lng: number } }[]): RuntimePlace[] {
  const path = join(dir, OVERTURE_FILE);
  if (!existsSync(path)) return [];
  const closed = closedIds(dir);
  return lodgingExamples(OvertureFile.parse(readJson(path)).places).filter((p) => !closed.has(p.id)).map((p) => {
    return {
      id: p.id,
      kind: "lodging",
      name: cleanName(p.name),
      geo: p.geo,
      neighborhood: nearestNeighborhood(neighborhoods, p.region, p.geo),
      region: p.region,
      tags: { tourism: p.tourism, ...(p.website ? { website: p.website } : {}) },
      wikidata: null,
      source: "overture",
    };
  });
}

/**
 * Opening hours checked on the web, by data dir, for places OSM leaves without them.
 *   - Spitzkopf: the trail to the summit opens on weekend mornings (NSC Total 30/03/2023, read 05/12/2026;
 *     notices.ts "spitzkopf-horario" tells to confirm). Before, the engine put it on weekdays.
 *   - Wineries of São Joaquim: visits Tuesday to Saturday, on their own sites (Villaggio Bassetti, Pericó) or a
 *     guide of 27/11/2026 (Leone di Venezia), read 12/12/2026 (experiences.json).
 */
const HOURS_OVERRIDES: Record<string, Record<string, string>> = {
  // Cristo Luz (13/12/2026): Civitatis and Grupo Dicas agree on 16h to midnight; Sunday may open earlier.
  "balneario-camboriu": { "complexo-turistico-cristo-luz": "Mo-Su 16:00-24:00", "casa-do-camarao-centro": "We-Mo 11:00-23:30", "casa-da-lagosta": "Mo-Su 11:00-22:00",
    "porto-camaroes": "Mo-Su 11:00-24:00", "o-pharol": "Mo-Su 11:30-24:00", "general-pepper": "Mo-Su 11:00-24:00", "pontocom-pizza": "Mo-Su 18:30-23:00", "lucca-bistro": "Mo-Sa 19:00-23:30; Sa,Su 11:30-15:30" },
  // Abendbrothaus: three guides agree on Sunday lunch only. Bierhaus: the sources disagree; only the days all of them give (13/12/2026).
  blumenau: { spitzkopf: "Sa,Su 08:00-12:30", "restaurante-abendbrothaus": "Su 11:30-15:30", "setor-4-eisenbahn-bierhaus": "Tu-Fr 11:30-14:30" },
  // Days and hours each page gives; Tatuíra only publishes Thursday to Sunday (13/12/2026).
  bombinhas: { "restaurante-e-petiscaria-casa-da-lagosta": "Su-Th 11:00-17:00; Fr,Sa 11:00-22:00", "especiarias-do-mar": "We-Mo 11:30-16:00", "tatuira-petisqueira": "Th-Sa 11:30-22:00; Su 11:30-20:00", "berro-d-agua": "Su-Fr 10:00-23:00; Sa 10:00-16:30", "cesar-restaurante": "Mo-Su 11:30-23:00",
    "marolas-restaurante-e-petiscaria": "Th-Tu 09:00-17:00", "lacador-restaurante-e-petiscaria": "We-Mo 11:00-17:00", "tomatino-cantina-italiana-bombinhas": "Su-Th 11:45-22:30; Fr 11:00-17:00; Sa 18:45-22:45" },
  // From the same guide lists as the reasons in cuisine-curated.json: several beach houses only open by day (13/12/2026).
  garopaba: {
    "tasca-dos-acores": "Su 11:30-15:30; We,Th 18:00-21:45; Fr,Sa 11:30-15:30,18:00-21:45", "parador-garopaba": "Su 11:00-17:00; We-Sa 11:00-23:00", "restaurante-casarao": "Su,Sa 09:00-17:00; Mo,Tu,Th,Fr 09:00-16:00",
    zanoni: "Su 12:00-16:00; Th 19:00-23:00; Fr,Sa 12:00-16:00,19:00-23:00", "restaurante-engenho-do-mar": "Mo-Su 12:00-23:00", "restaurante-mirador": "Mo-Su 12:30-22:00", "lua-marinha": "Su 12:00-23:00; Th 18:00-24:00; Fr,Sa 12:00-24:00" },
  // Pequeno Príncipe closes at 18h–19h (it was the dinner of most trips); where sources disagree, only the hours they share.
  floripa: {
    "pequeno-principe": "Su 10:30-18:30; Mo-Th 10:30-18:00; Fr,Sa 10:30-19:00", "bar-do-arante": "Mo-Su 11:30-17:00", ostradamus: "Tu-Sa 12:00-22:30; Su 12:00-17:00",
    "rancho-acoriano-ribeirao-da-ilha": "Mo-Sa 11:00-23:00; Su 11:00-16:00", "trapiche-das-ostras": "Tu-Su 11:30-16:30", "muqueca-da-ilha": "Tu-Fr 10:30-23:00; Sa 10:00-23:00; Su 10:00-17:00",
  },
  urubici: {
    casarao: "Mo-Fr 11:30-14:30; Sa,Su 11:30-15:00", "bodegao-da-serra": "Fr-We 11:30-21:00", "restaurante-la-fondue-muller": "Mo 18:00-22:30; Tu-Th 18:30-22:30; Fr 18:30-23:00; Sa,Su 18:00-23:00",
    "restaurante-chateau-du-valle": "Mo-Th 18:00-22:00; Fr,Sa 18:00-23:00", montes: "Tu-Fr 12:00-15:00,19:00-22:00; Sa 12:00-22:00; Su 12:00-15:00", "rancho-urubici": "We-Mo 09:00-17:00",
    "manali-bistro": "Mo-Th 18:00-22:00; Fr,Sa 18:00-23:00", "pizzaria-rota-da-neve": "Su,Mo,We,Fr,Sa 11:30-23:00; Tu,Th 18:30-23:00", "la-morena": "Su 09:00-17:00,18:30-22:30; Mo,Tu 18:30-22:00; Th 09:00-17:00; Fr 11:30-15:00,18:30-22:00; Sa 11:30-15:00,18:00-23:00",
    "emporium-serra-do-sol": "Mo-Sa 18:30-22:30", imperio: "Mo-Sa 11:30-19:00",
    "vinicola-villaggio-bassetti": "Tu-Sa 09:00-17:00", "winery-leone-di-venezia": "Tu-Sa 11:00-15:00", "vinicola-perico": "Tu-Sa 11:00-16:00" },
};

/**
 * Sights people go up at the end of the day although OSM does not call them a viewpoint: they fit the sunset slot
 * like one (13/12/2026: the Cristo Luz never came in and the Big Wheel came at 9h).
 */
const SUNSET_SPOTS: Record<string, readonly string[]> = {
  "balneario-camboriu": ["complexo-turistico-cristo-luz", "fg-big-wheel"],
  // West side of the island and the mainland bay: the drafts describe the sunset there.
  floripa: ["praia-comprida", "praia-da-barra-do-sambaqui", "praia-do-cacupe-grande", "praia-do-sambaqui", "praia-do-bom-abrigo", "praia-do-itaguacu"],
};

/** The engine's tag for a curated experience; null for a winery without a visit (a shop). */
export const experienceTag = (e: { type: string; visit: boolean | null }) =>
  e.type === "colonial_cafe" ? "colonial_cafe" : e.type === "nightclub" ? "nightclub" : e.type === "winery" ? (e.visit ? "winery_visit" : null) : e.visit ? "brewery_visit" : "brewery";
const foursquareOf = (dir: string): FoursquareFile | null => (existsSync(join(dir, FOURSQUARE_FILE)) ? FoursquareFile.parse(readJson(join(dir, FOURSQUARE_FILE))) : null);
/** Out of the app: Foursquare's closures plus the hand-checked overrides (closed, duplicate or misplaced for good; works only until `ate`). */
const closedIds = (dir: string) => {
  const today = new Date().toISOString().slice(0, 10);
  const manual = existsSync(join(dir, CLOSED_OVERRIDES_FILE)) ? ClosedOverridesFile.parse(readJson(join(dir, CLOSED_OVERRIDES_FILE))) : [];
  return new Set([...(foursquareOf(dir)?.closed.map((c) => c.id) ?? []), ...manual.filter((c) => c.tipo !== "reforma" || (c.ate ?? "") >= today).map((c) => c.id)]);
};
const nearestNeighborhood = (neighborhoods: { id: string; region: string | null; geo: { lat: number; lng: number } }[], region: string, geo: { lat: number; lng: number }) => {
  const near = neighborhoods
    .filter((n) => n.region === region)
    .map((n) => ({ id: n.id, km: haversine(n.geo, geo) }))
    .sort((a, b) => a.km - b.km)[0];
  return near && near.km <= NEIGHBORHOOD_KM ? near.id : null;
};

function overtureMeals(dir: string, neighborhoods: { id: string; region: string | null; geo: { lat: number; lng: number } }[]): RuntimePlace[] {
  const fsq = foursquareOf(dir);
  const path = join(dir, OVERTURE_FILE);
  if (!fsq || !existsSync(path)) return [];
  return promotedMeals(OvertureFile.parse(readJson(path)).places, new Set(Object.keys(fsq.overture_confirmed))).map((p) => ({
    id: p.id,
    kind: p.kind,
    name: cleanName(p.name),
    geo: p.geo,
    neighborhood: nearestNeighborhood(neighborhoods, p.region, p.geo),
    region: p.region,
    tags: { amenity: p.amenity, ...(p.website ? { website: p.website } : {}) },
    wikidata: null,
    source: "overture",
  }));
}

/** What Foursquare says the house serves, as the OSM `cuisine` the engine reads: picks have no other tag for it. */
const FSQ_CUISINE: [RegExp, string][] = [
  [/Seafood/, "seafood"], [/Sushi|Japanese/, "japanese"], [/Pizzeria/, "pizza"], [/Burger/, "burger"], [/Steakhouse|Churrascaria|BBQ/, "steak_house"],
  [/Vegan and Vegetarian/, "vegetarian"], [/Italian/, "italian"], [/Asian/, "asian"], [/Brazilian/, "brazilian"],
];
const picksOf = (dir: string): PicksFile => (existsSync(join(dir, PICKS_FILE)) ? PicksFile.parse(readJson(join(dir, PICKS_FILE))) : []);
function pickedPlaces(dir: string, neighborhoods: { id: string; region: string | null; geo: { lat: number; lng: number } }[]): RuntimePlace[] {
  const picks = picksOf(dir);
  if (!picks.length) return [];
  const overture = new Map(OvertureFile.parse(readJson(join(dir, OVERTURE_FILE))).places.map((p) => [p.id, p]));
  const fsq = new Map(foursquareOf(dir)?.search_only.map((p) => [p.fsq_id, p]));
  return picks.flatMap((pick) => {
    const o = pick.fsq_id || pick.owner ? undefined : overture.get(pick.id);
    const f = pick.fsq_id ? fsq.get(pick.fsq_id) : undefined;
    const geo = pick.owner?.geo ?? o?.geo ?? f?.geo;
    if (!geo) return []; // validate.ts reports it
    const kind = pickKind(pick.type);
    // Foursquare has no region of ours: the one of the closest neighborhood, as for the night clubs.
    const region = o?.region ?? neighborhoods.filter((n) => n.region).map((n) => ({ n, km: haversine(n.geo, geo) })).sort((a, b) => a.km - b.km)[0]?.n.region;
    if (!region) return [];
    const site = o?.website;
    const cuisine = pick.type === "restaurant" && f ? FSQ_CUISINE.find(([re]) => re.test(f.category))?.[1] : undefined;
    const place: RuntimePlace = {
      id: pick.id,
      kind,
      name: pick.name ?? cleanName((o ?? f)!.name),
      geo,
      neighborhood: nearestNeighborhood(neighborhoods, region, geo),
      region,
      tags: { [kind === "lodging" ? "tourism" : "amenity"]: pick.type, ...(cuisine ? { cuisine } : {}), ...(site ? { website: site } : {}), ...(pick.owner?.capacity ? { capacity: String(pick.owner.capacity) } : {}) },
      wikidata: null,
      source: pick.owner ? "owner" : o ? "overture" : "foursquare",
    };
    return [place];
  });
}

/** Ids of the Overture places the runtime already carries (lodging examples): left out of the search file. */
export function promotedOvertureIds(dir: string): Set<string> {
  const path = join(dir, OVERTURE_FILE);
  if (!existsSync(path)) return new Set();
  const places = OvertureFile.parse(readJson(path)).places;
  const confirmed = new Set(Object.keys(foursquareOf(dir)?.overture_confirmed ?? {}));
  // Curated breweries and colonial cafés already ride in the runtime too.
  const curated = existsSync(join(dir, EXPERIENCES_FILE)) ? ExperiencesFile.parse(readJson(join(dir, EXPERIENCES_FILE))).items.map((e) => e.id) : [];
  return new Set([...lodgingExamples(places), ...promotedMeals(places, confirmed)].map((p) => p.id).concat([...closedIds(dir)], curated, picksOf(dir).map((p) => p.id)));
}

/** Confirmed Overture eateries left out of the engine because OSM has the same house (isTwin): they stay in the search file. */
function repeatedMealIds(dir: string): string[] {
  const osm = ["restaurant", "bar"].flatMap((kind) => {
    const path = join(dir, CANDIDATES_DIR, `${kind}.json`);
    return existsSync(path) ? Candidate.array().parse(readJson(path)) : [];
  });
  const closed = closedIds(dir);
  return overtureMeals(dir, []).filter((p) => !closed.has(p.id) && osm.some((c) => isTwin(c, p))).map((p) => p.id);
}

export const runtimePath = (id: string) => join("src/prototype/runtime", `${id}.json`);
/** Search-only places (Overture) of a destination: a separate file, fetched only when the traveler searches. */
export const extrasPath = (id: string) => join("src/prototype/runtime", `${id}-busca.json`);

/**
 * [id, name, kind, lat, lng, region, locality, source?] — tuples keep thousands of rows small (no websites: search
 * does not need them). The 8th item "f" marks a Foursquare-only place (05/12/2026); absent = Overture.
 */
export const RuntimeExtras = z
  .object({
    source: z.string(),
    places: z.array(
      z.union([
        z.tuple([z.string(), z.string(), z.enum(["restaurant", "bar", "lodging"]), z.number(), z.number(), z.string(), z.string().nullable()]),
        z.tuple([z.string(), z.string(), z.enum(["restaurant", "bar", "lodging"]), z.number(), z.number(), z.string(), z.string().nullable(), z.literal("f")]),
      ]),
    ),
  })
  .strict();
export type RuntimeExtras = z.infer<typeof RuntimeExtras>;

/** From data/<dest>/overture.json; empty when the destination has no Overture import yet. */
export function buildExtras(dest: Destination): RuntimeExtras {
  const path = join(dest.dataDir, OVERTURE_FILE);
  if (!existsSync(path)) return { source: "", places: [] };
  const file = OvertureFile.parse(readJson(path));
  const promoted = promotedOvertureIds(dest.dataDir);
  for (const id of repeatedMealIds(dest.dataDir)) promoted.delete(id);
  const overture: RuntimeExtras["places"] = file.places.filter((p) => !promoted.has(p.id)).map((p) => [p.id, p.name, p.kind, Math.round(p.geo.lat * 1e4) / 1e4, Math.round(p.geo.lng * 1e4) / 1e4, p.region, p.locality]);
  // Foursquare-only food and drink (no twin in OSM or Overture): searchable, never picked by the engine alone.
  const fsq = foursquareOf(dest.dataDir);
  const idsFile = join(dest.dataDir, "ids.json");
  const known = existsSync(idsFile) ? Object.values((JSON.parse(readFileSync(idsFile, "utf8")) as { places: Record<string, string> }).places) : [];
  // Every id already taken: OSM (ids.json) and every Overture place, promoted or search-only.
  const used = new Set([...file.places.map((p) => p.id), ...known]);
  // A search-only place curated in experiences.json (a winery by fsq_id) is a real place now: not twice.
  const expPath = join(dest.dataDir, EXPERIENCES_FILE);
  const curated = new Set(existsSync(expPath) ? ExperiencesFile.parse(readJson(expPath)).items.flatMap((e) => (e.fsq_id ? [e.fsq_id] : [])) : []);
  for (const p of picksOf(dest.dataDir)) if (p.fsq_id) curated.add(p.fsq_id);
  const foursquare: RuntimeExtras["places"] = (fsq?.search_only ?? []).filter((p) => !curated.has(p.fsq_id)).map((p) => {
    const id = used.has(p.id) ? `${p.id}-${p.fsq_id.slice(0, 6).toLowerCase()}` : p.id;
    used.add(id);
    return [id, p.name, p.kind, Math.round(p.geo.lat * 1e4) / 1e4, Math.round(p.geo.lng * 1e4) / 1e4, regionOf(dest, p.geo), p.locality, "f"];
  });
  return {
    source: `Overture Maps Foundation, release ${file.release} (CDLA-Permissive-2.0)${fsq ? `; Foursquare OS Places, release ${fsq.release} (Apache-2.0)` : ""}`,
    places: [...overture, ...foursquare],
  };
}
export const serializeExtras = (data: RuntimeExtras) => `${JSON.stringify(data)}\n`;
export const serializeRuntime = (data: RuntimeData) => `${JSON.stringify(data)}\n`;

// ---------------------------------------------------------------------------
// Spanish (stage E2, 16/12/2026): a separate file per destination, fetched only by the Spanish pages
// ---------------------------------------------------------------------------

/** Short hash of the Portuguese a Spanish entry translates (SpanishFile `of`). */
export const ptHash = (...texts: (string | null | undefined)[]) => createHash("sha1").update(texts.map((t) => t ?? "").join("\n")).digest("hex").slice(0, 8);

/** What the Spanish pages need: [why, description] per draft, the curated cuisine reason and the programs' names. */
export type RuntimeSpanish = { drafts: Record<string, [string | null, string | null]>; cuisine: Record<string, string>; names: Record<string, string> };

/** The Portuguese texts of a runtime that reach the screen and need Spanish, with their hashes (data:es plan). */
export function spanishSources(data: RuntimeData, programIds: ReadonlySet<string>): {
  drafts: Record<string, { of: string; why: string | null; description: string | null }>;
  cuisine: Record<string, { of: string; why: string }>;
  names: Record<string, { of: string; name: string }>;
} {
  const drafts = Object.fromEntries(
    data.drafts
      .filter((d) => d.why_templates[0] || d.description)
      .map((d) => [d.id, { of: ptHash(d.why_templates[0], d.description), why: d.why_templates[0] ?? null, description: d.description ?? null }]),
  );
  const cuisineWhy = [
    ...Object.values(data.places).flatMap((list) => list.flatMap((p): [string, string][] => (p.tags["roteirosc:why"] ? [[p.id, p.tags["roteirosc:why"]]] : []))),
    ...data.sweets.flatMap(([id, , , , , , , why]): [string, string][] => (why ? [[id, why]] : [])),
  ];
  const cuisine = Object.fromEntries(cuisineWhy.map(([id, why]) => [id, { of: ptHash(why), why }]));
  const names = Object.fromEntries(
    Object.values(data.places)
      .flat()
      .filter((p) => programIds.has(p.id))
      .map((p) => [p.id, { of: ptHash(p.name), name: p.name }]),
  );
  return { drafts, cuisine, names };
}

/** Ids of the paid programs (tours.json): their names are descriptions ("Trilha guiada à ..."), so they get Spanish too. */
export const programIdsOf = (dir: string): Set<string> =>
  new Set(existsSync(join(dir, TOURS_FILE)) ? ToursFile.parse(readJson(join(dir, TOURS_FILE))).programs.map((p) => p.id) : []);

/** The Spanish file of a destination, keeping only fresh entries (same hash as today's Portuguese) for what is shown. */
export function buildSpanish(destination: Pick<Destination, "dataDir">, data: RuntimeData): RuntimeSpanish {
  const dir = destination.dataDir;
  const path = join(dir, SPANISH_FILE);
  const out: RuntimeSpanish = { drafts: {}, cuisine: {}, names: {} };
  if (!existsSync(path)) return out;
  const es = SpanishFile.parse(readJson(path));
  const src = spanishSources(data, programIdsOf(dir));
  for (const [id, e] of Object.entries(es.drafts)) {
    const pt = src.drafts[id];
    if (pt && pt.of === e.of) out.drafts[id] = [pt.why ? e.why : null, pt.description ? e.description : null];
  }
  for (const [id, e] of Object.entries(es.cuisine)) if (src.cuisine[id]?.of === e.of) out.cuisine[id] = e.why;
  for (const [id, e] of Object.entries(es.names)) if (src.names[id]?.of === e.of) out.names[id] = e.name;
  return out;
}

export const spanishPath = (id: string) => join("src/prototype/runtime", `${id}.es.json`);
export const serializeSpanish = (data: RuntimeSpanish) => `${JSON.stringify(data)}\n`;

/** Static copies for the browser, served by Workers assets (no CPU) at /dados/<name>. */
export const PUBLIC_DATA_DIR = "public/dados";

/** "<id>-<first 10 hex of sha256>.json": immutable, so browsers keep it in cache. */
export function assetName(id: string, text: string): string {
  return `${id}-${createHash("sha256").update(text).digest("hex").slice(0, 10)}.json`;
}

/** Places the "Montando" screen announces (beaches, trails, restaurants, attractions), known before any download. */
export const placeCount = (data: RuntimeData) => (["beach", "trail", "restaurant", "attraction"] as const).reduce((n, k) => n + (data.places[k]?.length ?? 0), 0);

export type OriginAssets = { index: string; shards: Record<string, string> };

/**
 * Month by month (index 0 = January), averaged over the destination's regions: mean daily rain chance (0–1),
 * sea temperature (°C, null inland) and mean maximum (°C). Small enough for the manifest, so the form can rank
 * long weekends and months by weather without downloading the destination (07/12/2026).
 */
export type ClimateSummary = { rain: number[]; sea: (number | null)[]; tmax: number[] };
export function climateSummary(data: RuntimeData): ClimateSummary {
  const months = Array.from({ length: 12 }, (_, i) => data.climate.filter((c) => c.month === i + 1));
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const round = (v: number, digits: number) => Math.round(v * 10 ** digits) / 10 ** digits;
  return {
    rain: months.map((rows) => round(mean(rows.map((c) => mean(c.rain_chance_by_day))), 2)),
    sea: months.map((rows) => {
      const seas = rows.flatMap((c) => (typeof c.sea_temp_c === "number" ? [c.sea_temp_c] : []));
      return seas.length ? round(mean(seas), 1) : null;
    }),
    tmax: months.map((rows) => round(mean(rows.map((c) => c.temp_max_c)), 1)),
  };
}

export const manifestSource = (assets: Record<string, string>, counts: Record<string, number>, origins: OriginAssets, extras: Record<string, string>, climate: Record<string, ClimateSummary>, spanish: Record<string, string>) =>
  `// Generated by \`npm run data:runtime\`. Do not edit: a test checks it matches the data.\nexport const RUNTIME_ASSETS = ${JSON.stringify(
    Object.fromEntries(Object.entries(assets).map(([id, name]) => [id, `/dados/${name}`])),
    null,
    2,
  )} as const;\n\nexport const RUNTIME_PLACE_COUNTS: Record<keyof typeof RUNTIME_ASSETS, number> = ${JSON.stringify(counts, null, 2)};\n\nexport const RUNTIME_ORIGINS: { index: string; shards: Record<string, string> } = ${JSON.stringify(
    { index: `/dados/${origins.index}`, shards: Object.fromEntries(Object.entries(origins.shards).map(([k, name]) => [k, `/dados/${ORIGIN_SHARDS_DIR}/${name}`])) },
    null,
    2,
  )};\n\n/** Search-only places (Overture) per destination, fetched when the traveler searches. */\nexport const RUNTIME_EXTRAS: Record<keyof typeof RUNTIME_ASSETS, string> = ${JSON.stringify(
    Object.fromEntries(Object.entries(extras).map(([id, name]) => [id, `/dados/${name}`])),
    null,
    2,
  )};\n\n/** Spanish texts per destination (stage E2), fetched only by the Spanish pages. */\nexport const RUNTIME_SPANISH: Record<keyof typeof RUNTIME_ASSETS, string> = ${JSON.stringify(
    Object.fromEntries(Object.entries(spanish).map(([id, name]) => [id, `/dados/${name}`])),
    null,
    2,
  )};\n\n/** Monthly weather per destination (climateSummary): the form ranks months and long weekends with it. */\nexport const RUNTIME_CLIMATE: Record<keyof typeof RUNTIME_ASSETS, { rain: number[]; sea: (number | null)[]; tmax: number[] }> = ${JSON.stringify(climate)};\n`;

// ---------------------------------------------------------------------------
// Destination preview: a few photos per destination for the form, without downloading its data
// ---------------------------------------------------------------------------

export const PREVIEW_PATH = "src/prototype/runtime/previews.ts";
export const PREVIEW_PHOTOS = 5;
export type PreviewPhoto = { name: string; url: string; width: number; height: number; author: string; license: string; page_url: string };

/** Commons thumbnails at 960 px (a standard Commons size; 640 is refused): sharp on a ~480 px slide at 2x. */
const thumb960 = (p: RuntimePhoto) =>
  p.source === "unsplash" ? `${p.url}&w=960&q=75&auto=format&fit=max` : p.local ? `${p.local}-${p.width >= 960 ? 960 : 500}.webp` : p.url.replace(/\/1280px-/, "/960px-");

/**
 * Postcards per destination, in order (06/12/2026, tech lead: "cartões postais, ordenados pelos pontos
 * turísticos principais"): the photo a visitor pictures first, well framed in the 16:10 slide. Hand-picked by
 * looking at every photo; a city without a list falls back to the automatic pick below. Never a cemetery, a
 * museum facade or a fort as the face of a city.
 */
export const PREVIEW_PICKS: Record<string, readonly string[]> = {
  florianopolis: ["ponte-hercilio-luz", "praia-da-lagoinha-do-leste", "mirante-da-lagoa-da-conceicao", "praia-mole", "praia-de-canasvieiras"],
  urubici: ["morro-da-igreja", "vista-da-serra-do-rio-do-rastro", "cascata-do-avencal", "cascata-veu-de-noiva"],
  bombinhas: ["praia-de-bombas", "mirante-de-mariscal", "trilha-da-sepultura", "praia-retiro-dos-padres", "mirante-do-morro-do-macaco"],
  "balneario-camboriu": ["praia-central-centro", "complexo-turistico-cristo-luz", "fg-big-wheel", "parque-unipraias", "praia-de-laranjeiras"],
  blumenau: ["parque-vila-germanica", "ponte-de-ferro", "teatro-carlos-gomes", "casa-do-imigrante-carl-weege", "spitzkopf"],
  garopaba: ["praia-do-rosa", "praia-do-silveira", "praia-da-barra"],
};

/**
 * Up to PREVIEW_PHOTOS landscape photos: the destination's postcards (`picks`) in order or, without a list,
 * alternating viewpoints and beaches/trails in a stable order. The same picture never shows twice (two places
 * can share one Commons file).
 */
export function destinationPreview(data: RuntimeData, picks?: readonly string[], overrides: Record<string, PreviewPhotoOverride> = {}): PreviewPhoto[] {
  const names = new Map<string, { name: string; kind: string }>();
  for (const [kind, list] of Object.entries(data.places)) for (const p of list ?? []) names.set(p.id, { name: p.name, kind });
  const all = Object.entries(data.photos)
    .filter(([id, p]) => names.has(id) && p.width >= p.height * 1.2)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  let order: typeof all;
  if (picks?.length) {
    const byId = new Map(all);
    order = picks.flatMap((id) => (byId.has(id) ? [[id, byId.get(id)!] as (typeof all)[number]] : []));
  } else {
    const views = all.filter(([id]) => names.get(id)!.kind === "attraction");
    const rest = all.filter(([id]) => names.get(id)!.kind !== "attraction");
    order = [];
    for (let i = 0; i < views.length || i < rest.length; i++) {
      if (views[i]) order.push(views[i]!);
      if (rest[i]) order.push(rest[i]!);
    }
  }
  const seen = new Set<string>();
  // A preview-only photo (preview-photos.ts) replaces the place's own, portrait allowed.
  if (picks?.length) {
    const ids = new Set(order.map(([id]) => id));
    for (const id of picks) if (overrides[id] && names.has(id) && !ids.has(id)) order.splice(picks.indexOf(id), 0, [id, data.photos[id] ?? ({} as RuntimePhoto)]);
  }
  const page = (id: string, p: RuntimePhoto) => overrides[id]?.page_url ?? p.page_url;
  const picked = order.filter(([id, p]) => !seen.has(page(id, p)) && Boolean(seen.add(page(id, p)))).slice(0, PREVIEW_PHOTOS);
  return picked.map(([id, p]) => {
    const o = overrides[id];
    if (o) return { name: names.get(id)!.name, ...o };
    return { name: names.get(id)!.name, url: thumb960(p), width: 960, height: Math.round((960 * p.height) / p.width), author: p.author, license: p.license, page_url: p.page_url };
  });
}

export const previewSource = (previews: Record<string, PreviewPhoto[]>) =>
  `// Generated by \`npm run data:runtime\`. Do not edit: a test checks it matches the data.\nexport type PreviewPhoto = { name: string; url: string; width: number; height: number; author: string; license: string; page_url: string };\n\n/** A few reviewed Commons photos per destination, for the destination preview in the form. */\nexport const DESTINATION_PREVIEW: Record<string, PreviewPhoto[]> = ${JSON.stringify(previews, null, 2)};\n`;

// ---------------------------------------------------------------------------
// Origins (data/br): every municipality + abroad, compact for the browser
// ---------------------------------------------------------------------------

export const ORIGINS_DATA_DIR = "data/br";
export const ORIGINS_RUNTIME_PATH = "src/prototype/runtime/origins.json";

/**
 * Tuples instead of objects (5.5k rows: field names would double the file).
 * airport: [iata, city, lat, lng, size, curated route or null];
 * origin: [id, name, region, lat, lng, [[airport index, km], ...] nearest first, bus plans?] (the bus plan
 * of each destination in `buses`, only where data/br/deonibus.json has one; layout in origins.ts).
 * Origins come sorted by population, largest first: the search ranks by position.
 */
const RuntimeRoute = z
  .object({ service: z.boolean(), direct: z.array(z.tuple([z.string(), z.boolean()])), via: z.string().nullable(), sure: z.boolean() })
  .strict();
/** Abroad (E3): road km and crossings per origin and destination, customs estimate, and the "Antes de cruzar" lines by country. Only in the "ext" shard. */
const RuntimeAbroad = z
  .object({
    /** [low season, high season, high-season months] per crossing. */
    customsHours: z.tuple([z.number(), z.number(), z.array(z.number())]),
    source: z.tuple([z.string(), z.string(), z.string()]),
    routes: z.record(z.string(), z.record(z.string(), z.tuple([z.number(), z.array(z.string())]))),
    notices: z.record(z.string(), z.array(z.tuple([z.string(), z.string(), z.string(), z.boolean(), z.boolean()]))),
  })
  .strict();
export const RuntimeOrigins = z
  .object({
    abroad: RuntimeAbroad.optional(),
    buses: z
      .object({
        to: z.array(z.string()),
        stops: z.array(z.tuple([z.string(), z.string()])),
        legs: z.array(z.tuple([z.number().int(), z.number().int(), z.union([z.literal(0), z.literal(1)])])),
        plans: z.array(z.object({ start: z.string().optional(), legs: z.array(z.number().int()).min(1).max(2) }).strict()),
      })
      .strict()
      .optional(),
    airports: z.array(z.tuple([z.string(), z.string(), z.number(), z.number(), z.enum(["large", "medium", "small"]), RuntimeRoute.nullable()])),
    origins: z.array(
      z.union([
        z.tuple([z.string(), z.string(), z.string(), z.number(), z.number(), z.array(z.tuple([z.number().int(), z.number()]))]),
        z.tuple([z.string(), z.string(), z.string(), z.number(), z.number(), z.array(z.tuple([z.number().int(), z.number()])), z.array(z.number().int())]),
      ]),
    ),
  })
  .strict();
export type RuntimeOrigins = z.infer<typeof RuntimeOrigins>;

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function buildOriginsRuntime(dir = ORIGINS_DATA_DIR): RuntimeOrigins {
  const { origins } = OriginsFile.parse(readJson(join(dir, "origins.json")));
  const { airports } = AirportsFile.parse(readJson(join(dir, "airports.json")));
  const deonibusPath = join(dir, "deonibus.json");
  const deonibus = existsSync(deonibusPath) ? DeonibusFile.parse(readJson(deonibusPath)).plans : {};
  const buses = emptyBusTable([...new Set(Object.values(deonibus).flatMap((p) => Object.keys(p)))].sort());
  const routesPath = join(dir, "airport-routes.json");
  const routes = new Map((existsSync(routesPath) ? AirportRoutesFile.parse(readJson(routesPath)).routes : []).map((r) => [r.iata, r]));
  const index = new Map(airports.map((a, i) => [a.iata, i]));
  const routeOf = (iata: string) => {
    const r = routes.get(iata);
    // "sure": the source is good enough to state a nonstop; low-confidence rows only hint a connection.
    return r ? { service: r.service, direct: r.direct.map((d): [string, boolean] => [d.to, d.seasonal]), via: r.via, sure: r.confidence !== "low" } : null;
  };
  const borderPath = join(dir, BORDER_ROUTES_FILE);
  const noticesPath = join(dir, BORDER_NOTICES_FILE);
  const border = existsSync(borderPath) ? BorderRoutesFile.parse(readJson(borderPath)) : null;
  const notices = existsSync(noticesPath) ? BorderNoticesFile.parse(readJson(noticesPath)) : {};
  const abroad: RuntimeOrigins["abroad"] = border
    ? {
        customsHours: [border.aduanaHoras.baixa, border.aduanaHoras.alta, border.aduanaHoras.mesesAlta],
        source: [border.fonte.label, border.fonte.url, border.calculadoEm],
        routes: border.rotas.reduce<Record<string, Record<string, [number, string[]]>>>((acc, r) => ({ ...acc, [r.origem]: { ...acc[r.origem], [r.destino]: [r.km, r.passos] } }), {}),
        notices: Object.fromEntries(Object.entries(notices as BorderNoticesFile).map(([country, lines]) => [country, (lines ?? []).map((l): [string, string, string, boolean, boolean] => [l.texto, l.url, l.verificadoEm, l.soAuto ?? false, l.soMenores ?? false])])),
      }
    : undefined;
  const rows = [...origins]
    .sort((a, b) => (b.population ?? 0) - (a.population ?? 0) || a.name.localeCompare(b.name, "pt") || a.id.localeCompare(b.id))
    .map((o): RuntimeOrigins["origins"][number] => {
      const near = o.airports.map((a): [number, number] => [index.get(a.iata)!, a.km]);
      const plans = deonibus[o.id];
      const row: [string, string, string, number, number, [number, number][]] = [o.id, o.name, o.region, round3(o.geo.lat), round3(o.geo.lng), near];
      return plans ? [...row, packBuses(buses, plans)] : row;
    });
  return {
    ...(abroad ? { abroad } : {}),
    ...(buses.to.length ? { buses } : {}),
    airports: airports.map((a) => [a.iata, a.city, round3(a.geo.lat), round3(a.geo.lng), a.size, routeOf(a.iata)]),
    origins: rows,
  };
}

export const serializeOrigins = (data: RuntimeOrigins | OriginIndex) => `${JSON.stringify(data)}\n`;

/** Subfolder of public/dados with one file per state shard. */
export const ORIGIN_SHARDS_DIR = "origens";

/** One shard per state (IBGE prefix) plus "ext", each with only the airports its origins use. */
export function shardOrigins(full: RuntimeOrigins): Record<string, OriginShard> {
  const out: Record<string, OriginShard> = {};
  for (const row of full.origins) {
    const key = originShardKey(row[0]);
    if (key !== "ext" && UF_BY_PREFIX[key] !== row[2]) throw new Error(`${row[0]} ${row[1]}: UF '${row[2]}' não bate com o prefixo ${key}`);
    const shard = (out[key] ??= { airports: [], origins: [] });
    const near = row[5].map(([i, km]): [number, number] => {
      const a = full.airports[i]!;
      let local = shard.airports.findIndex((x) => x[0] === a[0]);
      if (local < 0) local = shard.airports.push(a) - 1;
      return [local, km];
    });
    const plans = row[6] && full.buses ? packBuses((shard.buses ??= emptyBusTable(full.buses.to)), unpackBuses(full.buses, row[6])) : null;
    shard.origins.push(plans ? [row[0], row[1], row[2], row[3], row[4], near, plans] : [row[0], row[1], row[2], row[3], row[4], near]);
  }
  if (full.abroad && out.ext) out.ext = { abroad: full.abroad, ...out.ext };
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

/** Search index: names by population, and the box of each shard for geolocation. */
export function originIndex(full: RuntimeOrigins): OriginIndex {
  const bounds: OriginIndex["bounds"] = {};
  for (const [id, , , lat, lng] of full.origins) {
    const key = originShardKey(id);
    const b = (bounds[key] ??= [lat, lat, lng, lng]);
    bounds[key] = [Math.min(b[0], lat), Math.max(b[1], lat), Math.min(b[2], lng), Math.max(b[3], lng)];
  }
  return {
    bounds: Object.fromEntries(Object.entries(bounds).sort(([a], [b]) => a.localeCompare(b))),
    origins: full.origins.map(([id, name, region]) => (id.startsWith("ext-") ? [id, name, region] : [id, name])),
  };
}

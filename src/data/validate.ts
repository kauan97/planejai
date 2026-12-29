/**
 * Valida os JSON de cada destino (data/<destino>/) contra os schemas e checa as
 * referências entre arquivos. Roda no CI: qualquer erro quebra o build.
 *
 * Uso: npx tsx src/data/validate.ts [diretorio...]   (padrão: data/floripa)
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import {
  ComboRoutesFile,
  CANDIDATES_DIR,
  Candidate,
  DRAFTS_DIR,
  PlaceDraft,
  DATA_FILES,
  NEIGHBORHOOD_CANDIDATES_FILE,
  NeighborhoodCandidate,
  PLACES_DIR,
  Place,
  type IdMap,
  type SlugRenames,
  type Neighborhood,
  type Region,
  AirportsFile,
  AirportRoutesFile,
  BorderRoutesFile,
  BORDER_ROUTES_FILE,
  BorderNoticesFile,
  BORDER_NOTICES_FILE,
  OriginsFile,
  OriginOverrides,
  OVERTURE_FILE,
  FOURSQUARE_FILE,
  CLOSED_OVERRIDES_FILE,
  OUTSIDE_TOWN_FILE,
  OutsideTownFile,
  BEACH_STRUCTURE_FILE,
  BeachStructureFile,
  SPANISH_FILE,
  SpanishFile,
  ClosedOverridesFile,
  EXPERIENCES_FILE,
  TOURS_FILE,
  ToursFile,
  CURATED_CUISINE_FILE,
  REPUTATION_FILE,
  ReputationFile,
  BUSINESS_INFO_FILE,
  BusinessInfoFile,
  MEAL_PRICES_FILE,
  MealPriceFile,
  MEAL_PRICE_VALID_MONTHS,
  PICKS_FILE,
  PicksFile,
  DEAD_SITES_FILE,
  DeadSitesFile,
  type CuratedCuisineFile,
  ExperiencesFile,
  FoursquareFile,
  OVERTURE_IDS_FILE,
  OvertureFile,
  OvertureIds,
} from "./schemas";
import { AWAITING_IMPORT, DESTINATIONS, destinationByDir, type Destination } from "./destinations";

type Issue = { file: string; message: string };

const OPTIONAL_FILES = new Set(["photos.json", "photos-stock.json", "photo-overrides.json", "slug-renames.json", "cuisine-curated.json"]);

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

function check<T>(file: string, schema: z.ZodType<T>, data: unknown, issues: Issue[]): T | null {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  for (const i of result.error.issues) {
    issues.push({ file, message: `${i.path.join(".") || "(raiz)"}: ${i.message}` });
  }
  return null;
}

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const id of ids) (seen.has(id) ? dup : seen).add(id);
  return [...dup];
}

export function validate(dir: string): Issue[] {
  if (existsSync(join(dir, "origins.json"))) return validateOrigins(dir);
  const issues: Issue[] = [];
  const loaded: Record<string, unknown> = {};

  for (const [file, schema] of Object.entries(DATA_FILES)) {
    const path = join(dir, file);
    if (!existsSync(path)) {
      // Photos are optional: a destination can exist before `npm run data:photos` runs.
      if (!OPTIONAL_FILES.has(file)) issues.push({ file, message: "arquivo ausente" });
      continue;
    }
    loaded[file] = check(file, schema as z.ZodType<unknown>, readJson(path), issues);
  }

  const places: Place[] = [];
  const placesDir = join(dir, PLACES_DIR);
  if (existsSync(placesDir)) {
    for (const file of readdirSync(placesDir).filter((f) => f.endsWith(".json"))) {
      const label = `${PLACES_DIR}/${file}`;
      const parsed = check(label, z.array(Place), readJson(join(placesDir, file)), issues);
      if (!parsed) continue;
      const expectedKind = file.replace(/\.json$/, "");
      for (const p of parsed) {
        if (p.kind !== expectedKind) {
          issues.push({ file: label, message: `${p.id}: kind '${p.kind}' no arquivo de '${expectedKind}'` });
        }
      }
      places.push(...parsed);
    }
  } else {
    issues.push({ file: PLACES_DIR, message: "diretório ausente" });
  }

  // Referências entre arquivos
  const regions = (loaded["regions.json"] as Region[] | null) ?? [];
  const neighborhoods = (loaded["neighborhoods.json"] as Neighborhood[] | null) ?? [];
  const neighborhoodById = new Map(neighborhoods.map((n) => [n.id, n]));
  const placeIds = new Set(places.map((p) => p.id));

  for (const id of duplicates(places.map((p) => p.id))) {
    issues.push({ file: PLACES_DIR, message: `id duplicado: ${id}` });
  }
  for (const id of duplicates(neighborhoods.map((n) => n.id))) {
    issues.push({ file: "neighborhoods.json", message: `id duplicado: ${id}` });
  }

  const regionIds = new Set(regions.map((r) => r.id));
  const destination = destinationByDir(dir);
  if (destination) {
    for (const id of Object.keys(destination.regions)) {
      if (!regionIds.has(id)) issues.push({ file: "regions.json", message: `região '${id}' de destinations.ts ausente` });
    }
    for (const id of regionIds) {
      if (!(id in destination.regions)) issues.push({ file: "regions.json", message: `região '${id}' não existe em destinations.ts` });
    }
  }
  for (const n of neighborhoods) {
    if (!regionIds.has(n.region)) {
      issues.push({ file: "neighborhoods.json", message: `${n.id}: região '${n.region}' sem entrada em regions.json` });
    }
  }

  for (const p of places) {
    const n = neighborhoodById.get(p.neighborhood);
    if (!n) {
      issues.push({ file: PLACES_DIR, message: `${p.id}: bairro '${p.neighborhood}' não existe` });
    } else if (n.region !== p.region) {
      issues.push({ file: PLACES_DIR, message: `${p.id}: região '${p.region}' diverge da do bairro (${n.region})` });
    }
    if (p.duration_minutes.typical < p.duration_minutes.min) {
      issues.push({ file: PLACES_DIR, message: `${p.id}: duração típica menor que a mínima` });
    }
    if (p.kind === "trail") {
      if (!neighborhoodById.has(p.trail.start_neighborhood)) {
        issues.push({ file: PLACES_DIR, message: `${p.id}: bairro de início '${p.trail.start_neighborhood}' não existe` });
      }
      if (p.trail.ends_at && !placeIds.has(p.trail.ends_at)) {
        issues.push({ file: PLACES_DIR, message: `${p.id}: ends_at '${p.trail.ends_at}' não existe` });
      }
    }
    if (p.kind === "boat_tour" && !placeIds.has(p.boat_tour.departs_from) && !neighborhoodById.has(p.boat_tour.departs_from)) {
      issues.push({ file: PLACES_DIR, message: `${p.id}: departs_from '${p.boat_tour.departs_from}' não existe` });
    }
  }

  const candidateIds = validateCandidates(dir, (loaded["ids.json"] as IdMap | null) ?? null, destination, issues);
  for (const file of ["photos.json", "photos-stock.json"]) {
    const photos = (loaded[file] as Record<string, unknown> | null) ?? {};
    for (const id of Object.keys(photos)) {
      if (candidateIds && !candidateIds.has(id)) issues.push({ file, message: `${id}: lugar não existe em ${CANDIDATES_DIR}/` });
    }
  }
  validateDrafts(dir, candidateIds, issues);
  validateOverture(dir, candidateIds, destination, issues);
  validateFoursquare(dir, candidateIds, issues);
  validateClosedOverrides(dir, candidateIds, issues);
  validateOutsideTown(dir, candidateIds, issues);
  validateBeachStructure(dir, issues);
  validateSpanish(dir, issues);
  validateExperiences(dir, candidateIds, issues);
  validateCuratedCuisine(dir, (loaded["cuisine-curated.json"] as CuratedCuisineFile | null | undefined) ?? null, candidateIds, issues);
  validateReputation(dir, candidateIds, issues);
  validatePicks(dir, candidateIds, issues);
  validateTours(dir, candidateIds, issues);
  const renames = loaded["slug-renames.json"] as SlugRenames | null | undefined;
  const ids = loaded["ids.json"] as IdMap | null | undefined;
  if (renames && ids) {
    const current = new Set(Object.values(ids.places));
    for (const r of renames) {
      // An old slug is reserved forever: it redirects, it never names another place.
      if (current.has(r.from)) issues.push({ file: "slug-renames.json", message: `${r.from}: slug antigo voltou a ser usado em ids.json` });
      if (!current.has(r.to) && !renames.some((later) => later.from === r.to)) issues.push({ file: "slug-renames.json", message: `${r.to}: slug novo não existe em ids.json` });
    }
  }
  return issues;
}

/**
 * drafts/ (AI enrichment) is optional, but every draft must parse, point to a real candidate and,
 * among the places shown, carry a unique name per kind: two pages with the same title cannibalize
 * each other in search (SEO review, 09/11/2026).
 */
/** Fewer municipalities than this means the IBGE answer came truncated (Brazil has 5,570). */
const MIN_MUNICIPALITIES = 5500;
/** A destination's airport hub must match an airport of the list within this distance. */
const HUB_AIRPORT_MAX_KM = 5;

/** data/br: origins (IBGE + abroad) and their airports. */
export function validateOrigins(dir: string): Issue[] {
  const issues: Issue[] = [];
  const origins = check("origins.json", OriginsFile, readJson(join(dir, "origins.json")), issues);
  const airports = existsSync(join(dir, "airports.json"))
    ? check("airports.json", AirportsFile, readJson(join(dir, "airports.json")), issues)
    : (issues.push({ file: "airports.json", message: "arquivo ausente" }), null);
  if (existsSync(join(dir, "origin-overrides.json"))) check("origin-overrides.json", OriginOverrides, readJson(join(dir, "origin-overrides.json")), issues);
  if (!origins || !airports) return issues;
  for (const id of duplicates(origins.origins.map((o) => o.id))) issues.push({ file: "origins.json", message: `id duplicado: ${id}` });
  for (const iata of duplicates(airports.airports.map((a) => a.iata))) issues.push({ file: "airports.json", message: `aeroporto duplicado: ${iata}` });
  const iatas = new Set(airports.airports.map((a) => a.iata));
  for (const o of origins.origins) {
    for (const a of o.airports) if (!iatas.has(a.iata)) issues.push({ file: "origins.json", message: `${o.id}: aeroporto '${a.iata}' fora de airports.json` });
    if (o.country === "BR" && !/^\d{7}$/.test(o.id)) issues.push({ file: "origins.json", message: `${o.id}: município sem código IBGE` });
  }
  const br = origins.origins.filter((o) => o.country === "BR").length;
  if (br < MIN_MUNICIPALITIES) issues.push({ file: "origins.json", message: `só ${br} municípios (esperado ≥ ${MIN_MUNICIPALITIES})` });
  const hubIatas = new Set<string>();
  for (const d of Object.values(DESTINATIONS)) {
    const hub = d.hubs.airport;
    const match = airports.airports.find((a) => a.iata === hub.iata);
    if (!hub.iata || !match) issues.push({ file: "airports.json", message: `${d.id}: hub ${hub.short} sem IATA de airports.json` });
    else if (kmBetween(match.geo, hub.geo) > HUB_AIRPORT_MAX_KM) issues.push({ file: "airports.json", message: `${d.id}: ${hub.iata} fica a mais de ${HUB_AIRPORT_MAX_KM} km do hub` });
    if (hub.iata) hubIatas.add(hub.iata);
  }
  // Combined trips: road km and minutes between bases (npm run data:combo-routes).
  const comboPath = join(dir, "combo-routes.json");
  if (existsSync(comboPath)) check("combo-routes.json", ComboRoutesFile, readJson(comboPath), issues);
  const routesPath = join(dir, "airport-routes.json");
  const routes = existsSync(routesPath) ? check("airport-routes.json", AirportRoutesFile, readJson(routesPath), issues) : null;
  for (const iata of duplicates(routes?.routes.map((r) => r.iata) ?? [])) issues.push({ file: "airport-routes.json", message: `rota duplicada: ${iata}` });
  for (const r of routes?.routes ?? []) {
    for (const d of r.direct) if (!hubIatas.has(d.to)) issues.push({ file: "airport-routes.json", message: `${r.iata}: '${d.to}' não é aeroporto de destino` });
    if (r.via !== null && !iatas.has(r.via)) issues.push({ file: "airport-routes.json", message: `${r.iata}: conexão '${r.via}' fora de airports.json` });
  }
  // Abroad (E3): every foreign origin has a road route to every destination, and each country a notice.
  const borderPath = join(dir, BORDER_ROUTES_FILE);
  const border = existsSync(borderPath) ? check(BORDER_ROUTES_FILE, BorderRoutesFile, readJson(borderPath), issues) : null;
  if (border) {
    const have = new Set(border.rotas.map((r) => `${r.origem}>${r.destino}`));
    for (const o of origins.origins.filter((x) => x.country !== "BR"))
      for (const d of Object.keys(DESTINATIONS)) if (!have.has(`${o.id}>${d}`)) issues.push({ file: BORDER_ROUTES_FILE, message: `${o.id} → ${d}: sem rota` });
    for (const key of duplicates(border.rotas.map((r) => `${r.origem}>${r.destino}`))) issues.push({ file: BORDER_ROUTES_FILE, message: `rota duplicada: ${key}` });
  }
  const noticesPath = join(dir, BORDER_NOTICES_FILE);
  if (existsSync(noticesPath)) check(BORDER_NOTICES_FILE, BorderNoticesFile, readJson(noticesPath), issues);
  return issues;
}

function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** overture.json: schema, unique slugs that never repeat an OSM place, known regions, and the slug map. */
function validateOverture(dir: string, candidateIds: Set<string> | null, destination: Destination | undefined, issues: Issue[]): void {
  const path = join(dir, OVERTURE_FILE);
  if (!existsSync(path)) return;
  const file = check(OVERTURE_FILE, OvertureFile, readJson(path), issues);
  const ids = existsSync(join(dir, OVERTURE_IDS_FILE)) ? check(OVERTURE_IDS_FILE, OvertureIds, readJson(join(dir, OVERTURE_IDS_FILE)), issues) : (issues.push({ file: OVERTURE_IDS_FILE, message: "arquivo ausente" }), null);
  if (!file) return;
  for (const id of duplicates(file.places.map((p) => p.id))) issues.push({ file: OVERTURE_FILE, message: `slug duplicado: ${id}` });
  const mapped = new Set(Object.values(ids ?? {}));
  for (const p of file.places) {
    if (candidateIds?.has(p.id)) issues.push({ file: OVERTURE_FILE, message: `${p.id}: slug já é de um lugar do OSM` });
    if (destination && !(p.region in destination.regions)) issues.push({ file: OVERTURE_FILE, message: `${p.id}: região '${p.region}' não existe em ${destination.id}` });
    if (ids && !mapped.has(p.id)) issues.push({ file: OVERTURE_IDS_FILE, message: `${p.id}: sem entrada no mapa de slugs` });
  }
}

/** foursquare.json: schema, and every id it points at exists (an Overture slug, or one of our places). */
function validateFoursquare(dir: string, candidateIds: Set<string> | null, issues: Issue[]): void {
  const path = join(dir, FOURSQUARE_FILE);
  if (!existsSync(path)) return;
  const file = check(FOURSQUARE_FILE, FoursquareFile, readJson(path), issues);
  if (!file) return;
  const overture = existsSync(join(dir, OVERTURE_FILE)) ? new Set((readJson(join(dir, OVERTURE_FILE)) as { places: { id: string }[] }).places.map((p) => p.id)) : new Set<string>();
  for (const id of Object.keys(file.overture_confirmed)) if (!overture.has(id)) issues.push({ file: FOURSQUARE_FILE, message: `${id}: não existe em ${OVERTURE_FILE}` });
  for (const c of file.closed) if (!overture.has(c.id) && candidateIds && !candidateIds.has(c.id)) issues.push({ file: FOURSQUARE_FILE, message: `${c.id}: lugar fechado que não existe nos dados` });
}

/** closed-overrides.json: schema, and every id exists in our data. */
function validateClosedOverrides(dir: string, candidateIds: Set<string> | null, issues: Issue[]): void {
  const path = join(dir, CLOSED_OVERRIDES_FILE);
  if (!existsSync(path)) return;
  const file = check(CLOSED_OVERRIDES_FILE, ClosedOverridesFile, readJson(path), issues);
  if (!file) return;
  const overture = existsSync(join(dir, OVERTURE_FILE)) ? new Set((readJson(join(dir, OVERTURE_FILE)) as { places: { id: string }[] }).places.map((p) => p.id)) : new Set<string>();
  for (const c of file) if (!overture.has(c.id) && candidateIds && !candidateIds.has(c.id)) issues.push({ file: CLOSED_OVERRIDES_FILE, message: `${c.id}: lugar fechado que não existe nos dados` });
}

/** beach-structure.json: schema, and every lifeguard beach is a beach of our OSM candidates (once each). */
function validateBeachStructure(dir: string, issues: Issue[]): void {
  const path = join(dir, BEACH_STRUCTURE_FILE);
  if (!existsSync(path)) return;
  const file = check(BEACH_STRUCTURE_FILE, BeachStructureFile, readJson(path), issues);
  if (!file) return;
  const beachPath = join(dir, CANDIDATES_DIR, "beach.json");
  const beaches = new Set(existsSync(beachPath) ? (readJson(beachPath) as { id: string }[]).map((b) => b.id) : []);
  const seen = new Set<string>();
  for (const { id } of file.lifeguard.praias) {
    if (!beaches.has(id)) issues.push({ file: BEACH_STRUCTURE_FILE, message: `${id}: não é uma praia de ${CANDIDATES_DIR}/beach.json` });
    if (seen.has(id)) issues.push({ file: BEACH_STRUCTURE_FILE, message: `${id}: praia repetida` });
    seen.add(id);
  }
}

/** outside-town.json: schema, and every id exists in our data (OSM candidate, Overture or a pick). */
function validateOutsideTown(dir: string, candidateIds: Set<string> | null, issues: Issue[]): void {
  const path = join(dir, OUTSIDE_TOWN_FILE);
  if (!existsSync(path)) return;
  const file = check(OUTSIDE_TOWN_FILE, OutsideTownFile, readJson(path), issues);
  if (!file) return;
  const overture = existsSync(join(dir, OVERTURE_FILE)) ? (readJson(join(dir, OVERTURE_FILE)) as { places: { id: string }[] }).places.map((p) => p.id) : [];
  const picks = existsSync(join(dir, PICKS_FILE)) ? (readJson(join(dir, PICKS_FILE)) as { id: string }[]).map((p) => p.id) : [];
  const known = new Set([...overture, ...picks]);
  for (const o of file) if (!known.has(o.id) && candidateIds && !candidateIds.has(o.id)) issues.push({ file: OUTSIDE_TOWN_FILE, message: `${o.id}: lugar fora do município que não existe nos dados` });
}

/**
 * es.json (stage E2): schema only. A stale entry (its Portuguese changed) is not an error: the runtime leaves it out and
 * `npm run data:es -- plan` lists it again, so a daily publish is never blocked by a translation.
 */
function validateSpanish(dir: string, issues: Issue[]): void {
  const path = join(dir, SPANISH_FILE);
  if (existsSync(path)) check(SPANISH_FILE, SpanishFile, readJson(path), issues);
}

/** experiences.json: schema, every id exists in our data (OSM candidate or Overture), none listed as closed, no repeats. */
function validateExperiences(dir: string, candidateIds: Set<string> | null, issues: Issue[]): void {
  const path = join(dir, EXPERIENCES_FILE);
  if (!existsSync(path)) return;
  const file = check(EXPERIENCES_FILE, ExperiencesFile, readJson(path), issues);
  if (!file) return;
  const overture = existsSync(join(dir, OVERTURE_FILE)) ? new Set((readJson(join(dir, OVERTURE_FILE)) as { places: { id: string }[] }).places.map((p) => p.id)) : new Set<string>();
  const fsq = existsSync(join(dir, FOURSQUARE_FILE)) ? (readJson(join(dir, FOURSQUARE_FILE)) as { closed: { id: string }[]; nightlife?: { fsq_id: string }[]; search_only?: { fsq_id: string }[] }) : null;
  const searchOnly = new Set((fsq?.search_only ?? []).map((n) => n.fsq_id));
  const closed = new Set((fsq?.closed ?? []).map((c) => c.id));
  const nightlife = new Set((fsq?.nightlife ?? []).map((n) => n.fsq_id));
  for (const id of duplicates(file.items.map((e) => e.id))) issues.push({ file: EXPERIENCES_FILE, message: `id duplicado: ${id}` });
  for (const e of file.items) {
    if (e.fsq_id !== undefined) {
      if (e.type === "nightclub" ? !nightlife.has(e.fsq_id) : e.type === "winery" ? !searchOnly.has(e.fsq_id) : true)
        issues.push({ file: EXPERIENCES_FILE, message: `${e.id}: fsq_id ${e.fsq_id} não está no Foursquare (vida noturna para balada, busca para vinícola)` });
    } else if (!overture.has(e.id) && candidateIds && !candidateIds.has(e.id)) issues.push({ file: EXPERIENCES_FILE, message: `${e.id}: não existe nos dados (OSM ou Overture)` });
    if (closed.has(e.id)) issues.push({ file: EXPERIENCES_FILE, message: `${e.id}: o Foursquare diz que fechou` });
    if ((e.type === "colonial_cafe" || e.type === "nightclub") && e.visit !== null) issues.push({ file: EXPERIENCES_FILE, message: `${e.id}: \`visit\` só vale para cervejaria e vinícola (use null)` });
  }
}

/** tours.json: schema, a program never reuses an id of ours, a link always points to one. */
function validateTours(dir: string, candidateIds: Set<string> | null, issues: Issue[]): void {
  const path = join(dir, TOURS_FILE);
  if (!existsSync(path)) return;
  const file = check(TOURS_FILE, ToursFile, readJson(path), issues);
  if (!file) return;
  const listed = file.listed ?? [];
  for (const id of duplicates([...file.programs, ...file.links, ...listed].map((e) => e.id))) issues.push({ file: TOURS_FILE, message: `id duplicado: ${id}` });
  for (const p of file.programs) if (candidateIds?.has(p.id)) issues.push({ file: TOURS_FILE, message: `${p.id}: já é um lugar nosso (use links)` });
  for (const l of listed) if (candidateIds?.has(l.id)) issues.push({ file: TOURS_FILE, message: `${l.id}: já é um lugar nosso (use links)` });
  const experiences = existsSync(join(dir, EXPERIENCES_FILE)) ? new Set((readJson(join(dir, EXPERIENCES_FILE)) as { items: { id: string }[] }).items.map((e) => e.id)) : new Set<string>();
  for (const p of file.programs) for (const id of p.covers ?? []) if (candidateIds && !candidateIds.has(id)) issues.push({ file: TOURS_FILE, message: `${p.id}: covers ${id} não existe nos dados` });
  for (const l of file.links) if (candidateIds && !candidateIds.has(l.id) && !experiences.has(l.id)) issues.push({ file: TOURS_FILE, message: `${l.id}: não existe nos dados` });
}

/** reputation.json and dead-sites.json: schema, ids of ours, no repeats, and nothing both checked and taken out. */
function validateReputation(dir: string, candidateIds: Set<string> | null, issues: Issue[]): void {
  const overture = existsSync(join(dir, OVERTURE_FILE)) ? new Set((readJson(join(dir, OVERTURE_FILE)) as { places: { id: string }[] }).places.map((p) => p.id)) : new Set<string>();
  const experiences = existsSync(join(dir, EXPERIENCES_FILE)) ? new Set((readJson(join(dir, EXPERIENCES_FILE)) as { items: { id: string }[] }).items.map((e) => e.id)) : new Set<string>();
  const picks = new Set(existsSync(join(dir, PICKS_FILE)) ? (readJson(join(dir, PICKS_FILE)) as { id: string }[]).map((p) => p.id) : []);
  const known = (id: string) => !candidateIds || candidateIds.has(id) || overture.has(id) || experiences.has(id) || picks.has(id);
  const path = join(dir, REPUTATION_FILE);
  if (existsSync(path)) {
    const file = check(REPUTATION_FILE, ReputationFile, readJson(path), issues) ?? [];
    const out = new Set(existsSync(join(dir, CLOSED_OVERRIDES_FILE)) ? (readJson(join(dir, CLOSED_OVERRIDES_FILE)) as { id: string }[]).map((c) => c.id) : []);
    for (const id of duplicates(file.map((e) => e.id))) issues.push({ file: REPUTATION_FILE, message: `id duplicado: ${id}` });
    for (const { id } of file) {
      if (!known(id)) issues.push({ file: REPUTATION_FILE, message: `${id}: não existe nos dados` });
      if (out.has(id)) issues.push({ file: REPUTATION_FILE, message: `${id}: está em ${CLOSED_OVERRIDES_FILE}` });
    }
  }
  const ownerPath = join(dir, BUSINESS_INFO_FILE);
  if (existsSync(ownerPath)) {
    const file = check(BUSINESS_INFO_FILE, BusinessInfoFile, readJson(ownerPath), issues) ?? [];
    for (const id of duplicates(file.map((e) => e.id))) issues.push({ file: BUSINESS_INFO_FILE, message: `id duplicado: ${id}` });
    for (const { id } of file) if (!known(id)) issues.push({ file: BUSINESS_INFO_FILE, message: `${id}: não existe nos dados` });
  }
  const mealPath = join(dir, MEAL_PRICES_FILE);
  if (existsSync(mealPath)) {
    const file = check(MEAL_PRICES_FILE, MealPriceFile, readJson(mealPath), issues) ?? [];
    for (const id of duplicates(file.map((e) => e.id))) issues.push({ file: MEAL_PRICES_FILE, message: `id duplicado: ${id}` });
    for (const { id } of file) if (!known(id)) issues.push({ file: MEAL_PRICES_FILE, message: `${id}: não existe nos dados` });
    // Not an error: an expired price goes back to the estimate on its own.
    const soon = new Date(Date.now() + 90 * 864e5);
    soon.setUTCMonth(soon.getUTCMonth() - MEAL_PRICE_VALID_MONTHS);
    for (const e of file) if (e.measured_at <= soon.toISOString().slice(0, 10)) console.log(`  aviso ${MEAL_PRICES_FILE}: ${e.id} medido em ${e.measured_at}, vence em até 90 dias ou já venceu`);
  }
  const deadPath = join(dir, DEAD_SITES_FILE);
  if (existsSync(deadPath)) for (const { id } of check(DEAD_SITES_FILE, DeadSitesFile, readJson(deadPath), issues)?.sites ?? []) if (!known(id)) issues.push({ file: DEAD_SITES_FILE, message: `${id}: não existe nos dados` });
}

/** picks.json: each one exists in the open data it points at, is checked `ok`, is not closed and does not take an id already in use. */
function validatePicks(dir: string, candidateIds: Set<string> | null, issues: Issue[]): void {
  const path = join(dir, PICKS_FILE);
  if (!existsSync(path)) return;
  const file = check(PICKS_FILE, PicksFile, readJson(path), issues);
  if (!file) return;
  const list = <T>(name: string, pick: (raw: never) => T[]): T[] => (existsSync(join(dir, name)) ? pick(readJson(join(dir, name)) as never) : []);
  const overture = new Map(list(OVERTURE_FILE, (f: { places: { id: string; confidence: number }[] }) => f.places).map((p) => [p.id, p.confidence]));
  const fsq = existsSync(join(dir, FOURSQUARE_FILE)) ? FoursquareFile.parse(readJson(join(dir, FOURSQUARE_FILE))) : null;
  const searchOnly = new Set(fsq?.search_only.map((p) => p.fsq_id));
  const ok = new Set(list(REPUTATION_FILE, (f: { id: string; status: string }[]) => f).filter((r) => r.status === "ok").map((r) => r.id));
  const closed = new Set([...(fsq?.closed ?? []), ...list(CLOSED_OVERRIDES_FILE, (f: { id: string }[]) => f)].map((c) => c.id));
  const bad = (id: string, message: string) => issues.push({ file: PICKS_FILE, message: `${id}: ${message}` });
  for (const id of duplicates(file.map((p) => p.id))) bad(id, "id duplicado");
  const owners = new Map(list(BUSINESS_INFO_FILE, (f: { id: string; submission: number }[]) => f).map((o) => [o.id, o.submission]));
  const weak = new Set(list(REPUTATION_FILE, (f: { id: string; status: string }[]) => f).filter((r) => r.status === "weak").map((r) => r.id));
  for (const p of file) {
    // A house from "Cadastre seu negócio": approved, sealed, with a page of its own that shows it exists.
    if (p.owner) {
      if (overture.has(p.id) || candidateIds?.has(p.id)) bad(p.id, "id já usado por outro lugar: use o registro aberto, não o cadastro");
      if (owners.get(p.id) !== p.owner.submission) bad(p.id, `precisa da linha do envio ${p.owner.submission} em ${BUSINESS_INFO_FILE}`);
      if (!ok.has(p.id) && !weak.has(p.id)) bad(p.id, `precisa de "ok" ou "weak" em ${REPUTATION_FILE}`);
      if (closed.has(p.id)) bad(p.id, "consta como fechado");
      // The card's photo is served from public/: it must be there, at the size the card reserves (no layout shift).
      if (p.owner.photo && !existsSync(join(process.cwd(), "public", p.owner.photo.src))) bad(p.id, `foto ${p.owner.photo.src} não está em public/`);
      continue;
    }
    if (p.fsq_id !== undefined) {
      if (!searchOnly.has(p.fsq_id)) bad(p.id, `fsq_id ${p.fsq_id} não está em ${FOURSQUARE_FILE}`);
      if (overture.has(p.id) || candidateIds?.has(p.id)) bad(p.id, "id já usado por outro lugar");
    } else if (!overture.has(p.id)) bad(p.id, `não existe em ${OVERTURE_FILE}`);
    else if (overture.get(p.id)! < 0.8 && !fsq?.overture_confirmed[p.id]) bad(p.id, "confiança baixa no Overture e sem par no Foursquare");
    if (!ok.has(p.id)) bad(p.id, `precisa de um "ok" em ${REPUTATION_FILE}`);
    if (closed.has(p.id)) bad(p.id, "consta como fechado");
  }
}

/** cuisine-curated.json: every id is a place of ours (OSM, Overture or a pick), none listed as closed, no repeats. */
function validateCuratedCuisine(dir: string, file: CuratedCuisineFile | null, candidateIds: Set<string> | null, issues: Issue[]): void {
  if (!file) return;
  const picks = existsSync(join(dir, PICKS_FILE)) ? (readJson(join(dir, PICKS_FILE)) as { id: string }[]).map((p) => p.id) : [];
  const overture = new Set([...(existsSync(join(dir, OVERTURE_FILE)) ? (readJson(join(dir, OVERTURE_FILE)) as { places: { id: string }[] }).places.map((p) => p.id) : []), ...picks]);
  const closed = new Set(existsSync(join(dir, FOURSQUARE_FILE)) ? (readJson(join(dir, FOURSQUARE_FILE)) as { closed: { id: string }[] }).closed.map((c) => c.id) : []);
  for (const id of duplicates(file.map((e) => e.id))) issues.push({ file: CURATED_CUISINE_FILE, message: `id duplicado: ${id}` });
  for (const { id } of file) {
    if (!overture.has(id) && candidateIds && !candidateIds.has(id)) issues.push({ file: CURATED_CUISINE_FILE, message: `${id}: não existe nos dados (OSM, Overture ou picks)` });
    if (closed.has(id)) issues.push({ file: CURATED_CUISINE_FILE, message: `${id}: o Foursquare diz que fechou` });
  }
}

function validateDrafts(dir: string, candidateIds: Set<string> | null, issues: Issue[]): void {
  const draftsDir = join(dir, DRAFTS_DIR);
  if (!existsSync(draftsDir)) return;
  for (const file of readdirSync(draftsDir).filter((f) => f.endsWith(".json")).sort()) {
    const label = `${DRAFTS_DIR}/${file}`;
    const drafts = check(label, z.array(PlaceDraft), readJson(join(draftsDir, file)), issues);
    if (!drafts) continue;
    for (const id of duplicates(drafts.map((d) => d.id))) issues.push({ file: label, message: `id duplicado: ${id}` });
    const byName = new Map<string, string>();
    for (const d of drafts) {
      if (candidateIds && !candidateIds.has(d.id)) issues.push({ file: label, message: `${d.id}: lugar não existe em ${CANDIDATES_DIR}/` });
      if (d.skip) continue;
      const name = d.display_name.toLocaleLowerCase("pt-BR");
      const other = byName.get(name);
      if (other) issues.push({ file: label, message: `${d.id}: mesmo nome de ${other} ("${d.display_name}")` });
      else byName.set(name, d.id);
    }
  }
}

/** candidates/ is optional (exists after the first import), but when present it must be consistent. */
function validateCandidates(dir: string, ids: IdMap | null, destination: Destination | undefined, issues: Issue[]): Set<string> | null {
  const candidatesDir = join(dir, CANDIDATES_DIR);
  if (!existsSync(candidatesDir)) return null;

  const neighborhoodsLabel = `${CANDIDATES_DIR}/${NEIGHBORHOOD_CANDIDATES_FILE}`;
  const neighborhoodsPath = join(candidatesDir, NEIGHBORHOOD_CANDIDATES_FILE);
  const neighborhoods = existsSync(neighborhoodsPath)
    ? (check(neighborhoodsLabel, z.array(NeighborhoodCandidate), readJson(neighborhoodsPath), issues) ?? [])
    : (issues.push({ file: neighborhoodsLabel, message: "arquivo ausente" }), []);
  const neighborhoodRegion = new Map(neighborhoods.map((n) => [n.id, n.region]));
  for (const id of duplicates(neighborhoods.map((n) => n.id))) {
    issues.push({ file: neighborhoodsLabel, message: `id duplicado: ${id}` });
  }

  const placeSlugs = new Set(Object.values(ids?.places ?? {}));
  const neighborhoodSlugs = new Set(Object.values(ids?.neighborhoods ?? {}));
  for (const n of neighborhoods) {
    if (!neighborhoodSlugs.has(n.id)) issues.push({ file: neighborhoodsLabel, message: `${n.id}: slug fora de ids.json` });
  }

  const all: Candidate[] = [];
  const files = readdirSync(candidatesDir).filter((f) => f.endsWith(".json") && f !== NEIGHBORHOOD_CANDIDATES_FILE);
  for (const file of files) {
    const label = `${CANDIDATES_DIR}/${file}`;
    const parsed = check(label, z.array(Candidate), readJson(join(candidatesDir, file)), issues);
    if (!parsed) continue;
    const expectedKind = file.replace(/\.json$/, "");
    for (const c of parsed) {
      if (c.kind !== expectedKind) issues.push({ file: label, message: `${c.id}: kind '${c.kind}' no arquivo de '${expectedKind}'` });
      if (!placeSlugs.has(c.id)) issues.push({ file: label, message: `${c.id}: slug fora de ids.json` });
      if (destination) {
        const b = destination.bounds;
        if (c.geo.lat < b.minLat || c.geo.lat > b.maxLat || c.geo.lng < b.minLng || c.geo.lng > b.maxLng) {
          issues.push({ file: label, message: `${c.id}: coordenada fora da caixa de ${destination.name}` });
        }
        if (c.region !== null && !(c.region in destination.regions)) issues.push({ file: label, message: `${c.id}: região '${c.region}' não existe` });
      }
      if (c.neighborhood !== null) {
        if (!neighborhoodRegion.has(c.neighborhood)) {
          issues.push({ file: label, message: `${c.id}: bairro '${c.neighborhood}' não existe em ${neighborhoodsLabel}` });
        } else if (neighborhoodRegion.get(c.neighborhood) !== c.region) {
          issues.push({ file: label, message: `${c.id}: região '${c.region}' diverge da do bairro` });
        }
      }
    }
    all.push(...parsed);
  }
  for (const id of duplicates(all.map((c) => c.id))) {
    issues.push({ file: CANDIDATES_DIR, message: `id duplicado: ${id}` });
  }
  return new Set(all.map((c) => c.id));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dirs = process.argv.slice(2);
  let failed = 0;
  // No arguments: every destination in destinations.ts plus the origins (data/br).
  for (const dir of dirs.length ? dirs : [...Object.values(DESTINATIONS).filter((d) => !AWAITING_IMPORT.has(d.id)).map((d) => d.dataDir), "data/br"]) {
    const issues = validate(dir);
    if (issues.length === 0) {
      console.log(`OK: ${dir} válido.`);
      continue;
    }
    for (const i of issues) console.error(`✗ ${dir}/${i.file} — ${i.message}`);
    console.error(`\n${issues.length} problema(s) em ${dir}.`);
    failed += 1;
  }
  if (failed) process.exit(1);
}

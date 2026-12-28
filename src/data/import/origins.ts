/**
 * Origins: every Brazilian municipality (IBGE) plus a few foreign cities, each with the nearby
 * airports that have scheduled flights. All open data, fetched at build time:
 * - IBGE Localidades: code, name, UF;
 * - IBGE SIDRA 6579 (population estimate, latest year): only orders the search;
 * - Wikidata P1585 (IBGE code) → P625: coordinates of the seat;
 * - OurAirports (public domain): airports with `scheduled_service=yes` and an IATA code.
 */
import type { Airport, Origin, OriginsFile, AirportsFile } from "../schemas";
import { round } from "./geo";
import { fetchJson, type Fetcher } from "./http";
import { SPARQL_URL, type SparqlResponse } from "./wikidata";

export const IBGE_MUNICIPIOS_URL = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado";
export const SIDRA_PERIODS_URL = "https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos";
export const sidraPopulationUrl = (period: string) =>
  `https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/${period}/variaveis/9324?localidades=N6[all]`;
export const OURAIRPORTS_URL = "https://davidmegginson.github.io/ourairports-data/airports.csv";

/** Countries whose airports and cities we keep. */
export const COUNTRIES = { BR: "Brasil", AR: "Argentina", UY: "Uruguai", PY: "Paraguai", CL: "Chile" } as const;

/** Foreign cities offered as origin (the spec takes tourists from anywhere; these are the big flows to SC). */
export const FOREIGN_ORIGINS = [
  { id: "ext-buenos-aires", name: "Buenos Aires", country: "AR", wikidata: "Q1486" },
  { id: "ext-cordoba", name: "Córdoba", country: "AR", wikidata: "Q44210" },
  { id: "ext-rosario", name: "Rosario", country: "AR", wikidata: "Q52535" },
  { id: "ext-montevideu", name: "Montevidéu", country: "UY", wikidata: "Q1335" },
  { id: "ext-assuncao", name: "Assunção", country: "PY", wikidata: "Q2933" },
  { id: "ext-santiago", name: "Santiago", country: "CL", wikidata: "Q2887" },
  // E3 (19/12/2026): more cities with a real flow to SC, approved by the tech lead.
  { id: "ext-mendoza", name: "Mendoza", country: "AR", wikidata: "Q44237" },
  { id: "ext-la-plata", name: "La Plata", country: "AR", wikidata: "Q44059" },
  { id: "ext-mar-del-plata", name: "Mar del Plata", country: "AR", wikidata: "Q52607" },
  { id: "ext-santa-fe", name: "Santa Fe", country: "AR", wikidata: "Q44244" },
  { id: "ext-parana", name: "Paraná", country: "AR", wikidata: "Q44213" },
  { id: "ext-ciudad-del-este", name: "Ciudad del Este", country: "PY", wikidata: "Q192235" },
] as const satisfies readonly { id: string; name: string; country: keyof typeof COUNTRIES; wikidata: string }[];

/**
 * Airports kept per origin (straight line). The engine caps the road to the airport at 150 km, or
 * 400 km when the trip by land is very long (the Amazon, the Northeast): 300 km straight covers both.
 */
export const ORIGIN_AIRPORT_MAX_KM = 300;
export const ORIGIN_AIRPORT_MAX = 4;

export type IbgeMunicipio = { "municipio-id": number; "municipio-nome": string; "UF-sigla": string };
export type SidraPeriod = { id: string };
export type SidraResponse = { resultados: { series: { localidade: { id: string }; serie: Record<string, string> }[] }[] }[];

type LatLng = { lat: number; lng: number };

export function haversine(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** RFC 4180 CSV (quoted fields, "" escapes, commas and newlines inside quotes). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  if (!header) return [];
  return body.filter((r) => r.length === header.length).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]!])));
}

const SIZE: Record<string, Airport["size"]> = { large_airport: "large", medium_airport: "medium", small_airport: "small" };

export function parseAirports(csv: string): Airport[] {
  return parseCsv(csv)
    .filter((a) => a.iso_country! in COUNTRIES && a.scheduled_service === "yes" && /^[A-Z]{3}$/.test(a.iata_code ?? "") && a.type! in SIZE)
    .map((a) => ({
      iata: a.iata_code!,
      name: a.name!,
      // OurAirports writes "Rio De Janeiro": Portuguese particles go lowercase.
      city: (a.municipality || a.name!).replace(/ (D[aeo]s?|E) /g, (m) => m.toLowerCase()),
      country: a.iso_country!,
      geo: { lat: round(Number(a.latitude_deg), 5), lng: round(Number(a.longitude_deg), 5) },
      size: SIZE[a.type!]!,
    }))
    .sort((a, b) => a.iata.localeCompare(b.iata));
}

/** "Point(lng lat)" → { lat, lng }. */
export function parsePoint(wkt: string): LatLng | null {
  const m = /^Point\((-?[\d.]+) (-?[\d.]+)\)$/.exec(wkt.trim());
  return m ? { lat: Number(m[2]), lng: Number(m[1]) } : null;
}

export const COORDS_SPARQL = `SELECT ?item ?code ?coord WHERE {
  ?item wdt:P1585 ?code ; wdt:P625 ?coord .
  FILTER(STRLEN(?code) = 7)
}`;

export const foreignSparql = (ids: readonly string[]) => `SELECT ?item ?coord ?pop WHERE {
  VALUES ?item { ${ids.map((id) => `wd:${id}`).join(" ")} }
  ?item wdt:P625 ?coord .
  OPTIONAL { ?item wdt:P1082 ?pop }
}`;

/**
 * IBGE code → seat coordinates. Several items or coordinates for one code (duplicates, old
 * districts): the alphabetically first item, then first coordinate, wins, so runs are deterministic.
 */
export function parseCoords(response: SparqlResponse): Map<string, LatLng> {
  const rows = response.results.bindings
    .map((b) => ({ code: b.code?.value ?? "", item: b.item?.value ?? "", coord: b.coord?.value ?? "" }))
    .filter((r) => /^\d{7}$/.test(r.code))
    .sort((a, b) => a.code.localeCompare(b.code) || a.item.localeCompare(b.item) || a.coord.localeCompare(b.coord));
  const out = new Map<string, LatLng>();
  for (const r of rows) {
    if (out.has(r.code)) continue;
    const p = parsePoint(r.coord);
    // Inside Brazil only (a few items carry a coordinate on the wrong globe or a typo).
    if (p && p.lat > -34 && p.lat < 6 && p.lng > -74 && p.lng < -28) out.set(r.code, p);
  }
  return out;
}

/** Population by IBGE code from the SIDRA answer. */
export function parsePopulation(response: SidraResponse, period: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of response[0]?.resultados[0]?.series ?? []) {
    const n = Number(s.serie[period]);
    if (Number.isFinite(n) && n > 0) out.set(s.localidade.id, n);
  }
  return out;
}

/** A Brazilian airport this close to a foreign city is across the bridge (Ciudad del Este ↔ Foz do Iguaçu, ~10 km). */
export const BORDER_AIRPORT_KM = 30;

/** Airports of the same country within ORIGIN_AIRPORT_MAX_KM, nearest first (ties by IATA, deterministic); abroad, also a Brazilian one across the border. */
export function nearbyAirports(geo: LatLng, country: string, airports: Airport[]): Origin["airports"] {
  return airports
    .map((a) => ({ a, km: Math.round(haversine(geo, a.geo)) }))
    .filter(({ a, km }) => a.country === country || (country !== "BR" && a.country === "BR" && km <= BORDER_AIRPORT_KM))
    .map(({ a, km }) => ({ iata: a.iata, km }))
    .filter((a) => a.km <= ORIGIN_AIRPORT_MAX_KM)
    .sort((a, b) => a.km - b.km || a.iata.localeCompare(b.iata))
    .slice(0, ORIGIN_AIRPORT_MAX);
}

export type OriginInputs = {
  municipios: IbgeMunicipio[];
  population: Map<string, number>;
  coords: Map<string, LatLng>;
  overrides: Record<string, LatLng>;
  foreign: Map<string, { geo: LatLng; population: number | null }>;
  airports: Airport[];
};

/** Builds the origins; throws listing the municipalities without coordinates (fix in origin-overrides.json). */
export function buildOrigins(input: OriginInputs): Origin[] {
  const missing: string[] = [];
  const origins: Origin[] = [];
  const add = (o: Omit<Origin, "airports">) => origins.push({ ...o, airports: nearbyAirports(o.geo, o.country, input.airports) });
  for (const m of input.municipios) {
    const id = String(m["municipio-id"]);
    const geo = input.overrides[id] ?? input.coords.get(id);
    if (!geo) {
      missing.push(`${id} ${m["municipio-nome"]} (${m["UF-sigla"]})`);
      continue;
    }
    add({
      id,
      name: m["municipio-nome"],
      region: m["UF-sigla"],
      country: "BR",
      geo: { lat: round(geo.lat, 4), lng: round(geo.lng, 4) },
      population: input.population.get(id) ?? null,
    });
  }
  if (missing.length) throw new Error(`municípios sem coordenada no Wikidata (corrija em origin-overrides.json):\n${missing.join("\n")}`);
  for (const f of FOREIGN_ORIGINS) {
    const found = input.foreign.get(f.wikidata);
    if (!found) throw new Error(`cidade do exterior sem coordenada no Wikidata: ${f.name} (${f.wikidata})`);
    add({
      id: f.id,
      name: f.name,
      region: COUNTRIES[f.country],
      country: f.country,
      geo: { lat: round(found.geo.lat, 4), lng: round(found.geo.lng, 4) },
      population: found.population,
    });
  }
  return origins.sort((a, b) => a.id.localeCompare(b.id));
}

/** Foreign cities: first coordinate, largest population (Wikidata keeps one value per census). */
export function parseForeign(response: SparqlResponse): Map<string, { geo: LatLng; population: number | null }> {
  const out = new Map<string, { geo: LatLng; population: number | null }>();
  const rows = [...response.results.bindings].sort((a, b) => (a.coord?.value ?? "").localeCompare(b.coord?.value ?? ""));
  for (const b of rows) {
    const id = b.item?.value.split("/").pop();
    const geo = b.coord ? parsePoint(b.coord.value) : null;
    if (!id || !geo) continue;
    const pop = b.pop ? Number(b.pop.value) : null;
    const current = out.get(id);
    out.set(id, {
      geo: current?.geo ?? geo,
      population: Math.max(current?.population ?? 0, pop && Number.isFinite(pop) ? Math.round(pop) : 0) || null,
    });
  }
  return out;
}

const latest = (a: string, b: string) => (a > b ? a : b);

export async function importOrigins(
  fetcher: Fetcher,
  overrides: Record<string, LatLng>,
): Promise<{ origins: OriginsFile; airports: AirportsFile }> {
  const sparql = (query: string) =>
    fetchJson<SparqlResponse>(fetcher, `${SPARQL_URL}?${new URLSearchParams({ query, format: "json" })}`, {
      headers: { Accept: "application/sparql-results+json" },
    });
  const municipios = await fetchJson<IbgeMunicipio[]>(fetcher, IBGE_MUNICIPIOS_URL);
  const periods = await fetchJson<SidraPeriod[]>(fetcher, SIDRA_PERIODS_URL);
  const period = periods.data.map((p) => p.id).reduce(latest);
  const population = await fetchJson<SidraResponse>(fetcher, sidraPopulationUrl(period));
  const coords = await sparql(COORDS_SPARQL);
  const foreign = await sparql(foreignSparql(FOREIGN_ORIGINS.map((f) => f.wikidata)));
  const csv = await fetcher(OURAIRPORTS_URL, { headers: { Accept: "text/csv" } });

  const airports = parseAirports(csv.body);
  const origins = buildOrigins({
    municipios: municipios.data,
    population: parsePopulation(population.data, period),
    coords: parseCoords(coords.data),
    overrides,
    foreign: parseForeign(foreign.data),
    airports,
  });
  const used = new Set(origins.flatMap((o) => o.airports.map((a) => a.iata)));
  const ibgeDate = [municipios.fetchedAt, population.fetchedAt].reduce(latest);
  const wikidataDate = [coords.fetchedAt, foreign.fetchedAt].reduce(latest);
  return {
    origins: {
      sources: [
        { type: "ibge", ref: IBGE_MUNICIPIOS_URL, fetched_at: municipios.fetchedAt },
        { type: "ibge", ref: sidraPopulationUrl(period), fetched_at: ibgeDate },
        { type: "wikidata", ref: "P1585 + P625 (coordenada da sede)", fetched_at: wikidataDate },
        { type: "ourairports", ref: OURAIRPORTS_URL, fetched_at: csv.fetchedAt },
      ],
      origins,
    },
    // Only the airports some origin uses (the destination airports are among them).
    airports: { sources: [{ type: "ourairports", ref: OURAIRPORTS_URL, fetched_at: csv.fetchedAt }], airports: airports.filter((a) => used.has(a.iata)) },
  };
}

import { nearestRegion, type Destination } from "../destinations";
import {
  Candidate as CandidateSchema,
  CandidateKind,
  geoWithin,
  type Candidate,
  type ClimateMonth,
  type IdMap,
  type NeighborhoodCandidate,
  type Region,
  type RegionId,
  type WikidataFacts,
} from "../schemas";
import {
  areaKm2,
  findNeighborhood,
  labelPoint,
  parseNeighborhoodShapes,
  regionLabelPoint,
  regionRing,
  round,
  type NeighborhoodShape,
} from "./geo";
import type { Fetcher } from "./http";
import { fetchClimate } from "./open-meteo";
import { buildNeighborhoodsQuery, buildPlacesQuery, parsePlaces, runOverpass, type RawPlace } from "./overpass";
import { assignSlugs, sortKeys } from "./slugs";
import { fetchWikidata } from "./wikidata";

export type ImportOptions = {
  destination: Destination;
  fetcher: Fetcher;
  /** Place kinds to import; the others keep their current files. */
  kinds: readonly CandidateKind[];
  existingIds: IdMap;
  /** Slugs renamed away by hand (slug-renames.json): never assigned again. */
  reservedSlugs?: readonly string[];
  neighborhoodRegions: Record<string, RegionId>;
  climate: boolean;
  log: (message: string) => void;
};

export type KindReport = {
  found: number;
  merged: number;
  outOfBounds: number;
  /** Same OSM object already taken by a higher-priority kind in this run (e.g. a beach tagged tourism=attraction). */
  otherKind: number;
  withoutNeighborhood: number;
  withWikidata: number;
  withImage: number;
};

export type ImportResult = {
  neighborhoods: NeighborhoodCandidate[];
  regions: Region[];
  candidates: Partial<Record<CandidateKind, Candidate[]>>;
  climate: ClimateMonth[] | null;
  ids: IdMap;
  warnings: string[];
  report: Partial<Record<CandidateKind, KindReport>>;
};

const relationIds = (d: Destination): number | number[] => (typeof d.osmRelation === "number" ? d.osmRelation : d.osmRelation.map((r) => r.id));

/**
 * One query for a single-town destination (same query, same cache as always); town by town otherwise, so
 * each neighborhood knows its town (the slug qualifier when a name repeats). A neighborhood returned by
 * two towns (shared border) keeps the first.
 */
async function neighborhoodShapes(fetcher: Fetcher, d: Destination): Promise<{ shapes: (NeighborhoodShape & { town: string | null })[]; fetchedAt: string }> {
  if (typeof d.osmRelation === "number") {
    const res = await runOverpass<unknown>(fetcher, buildNeighborhoodsQuery(d.osmRelation, d.neighborhoodAdminLevel));
    return { shapes: parseNeighborhoodShapes(res.data).map((s) => ({ ...s, town: null })), fetchedAt: res.fetchedAt };
  }
  const out: (NeighborhoodShape & { town: string | null })[] = [];
  let fetchedAt = "";
  for (const { id, town } of d.osmRelation) {
    const res = await runOverpass<unknown>(fetcher, buildNeighborhoodsQuery(id, d.neighborhoodAdminLevel));
    if (res.fetchedAt > fetchedAt) fetchedAt = res.fetchedAt;
    for (const s of parseNeighborhoodShapes(res.data)) if (!out.some((o) => o.osm === s.osm)) out.push({ ...s, town });
  }
  return { shapes: out, fetchedAt };
}

type LocatedShape = NeighborhoodShape & { slug: string; region: RegionId | null };

const osmSource = (ref: string, fetchedAt: string) => ({ type: "osm" as const, ref, fetched_at: fetchedAt });
const wikidataSource = (id: string, fetchedAt: string) => ({
  type: "wikidata" as const,
  ref: `https://www.wikidata.org/wiki/${id}`,
  fetched_at: fetchedAt,
});
const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export async function importDestination(options: ImportOptions): Promise<ImportResult> {
  const { destination, fetcher, kinds, existingIds, neighborhoodRegions, log, reservedSlugs = [] } = options;
  const warnings: string[] = [];
  const warn = (message: string) => {
    warnings.push(message);
    log(`  ! ${message}`);
  };
  const inBounds = geoWithin(destination.bounds);

  // 1. Neighborhoods
  log("Bairros (OSM)");
  const { shapes, fetchedAt: shapesFetchedAt } = await neighborhoodShapes(fetcher, destination);
  const neighborhoodSlugs = assignSlugs(
    shapes.map((s) => ({ refs: [s.osm], name: s.name, qualifier: s.town })),
    existingIds.neighborhoods,
  );
  const located: LocatedShape[] = shapes.map((shape, i) => {
    const slug = neighborhoodSlugs.slugs[i]!;
    const region = neighborhoodRegions[slug] ?? null;
    if (!region) warn(`bairro '${slug}' sem região em neighborhood-regions.json`);
    return { ...shape, slug, region };
  });
  for (const slug of Object.keys(neighborhoodRegions)) {
    if (!located.some((s) => s.slug === slug)) warn(`neighborhood-regions.json cita '${slug}', que não veio do OSM`);
  }
  log(`  ${located.length} bairros`);

  // 2. Regions: union of their neighborhoods
  log("Regiões");
  const regions: Region[] = [];
  const regionFeatures = new Map<RegionId, LocatedShape[]>();
  for (const shape of located) {
    if (shape.region) regionFeatures.set(shape.region, [...(regionFeatures.get(shape.region) ?? []), shape]);
  }
  for (const [id, def] of Object.entries(destination.regions)) {
    const members = regionFeatures.get(id);
    // Rural regions have no neighborhood in OSM: no polygon, the declared center stands in.
    if (!members) warn(`região '${id}' sem nenhum bairro`);
    regions.push({ id, name: def.label, polygon: members ? regionRing(members.map((m) => m.feature)) : null, travel_minutes: {} });
  }
  for (const region of new Set(Object.values(neighborhoodRegions))) {
    if (!(region in destination.regions)) warn(`neighborhood-regions.json usa a região '${region}', que não existe em destinations.ts`);
  }
  log(`  ${regions.length} regiões`);

  // 3. Places per kind. Kinds run in priority order (ALL_KINDS order) and an OSM object belongs
  // to the first kind that claims it, so one object never gets two slugs.
  const raw: RawPlace[] = [];
  const report: Partial<Record<CandidateKind, KindReport>> = {};
  const fetchedAtByKind = new Map<CandidateKind, string>();
  const claimed = new Set<string>();
  const ordered = ALL_KINDS.filter((kind) => kinds.includes(kind));
  for (const kind of ordered) {
    log(`Lugares: ${kind} (OSM)`);
    const extra = (destination.extraSelectors as Partial<Record<CandidateKind, string[]>> | undefined)?.[kind] ?? [];
    const elements = (destination.extraOsm as Partial<Record<CandidateKind, string[]>> | undefined)?.[kind] ?? [];
    const res = await runOverpass(fetcher, buildPlacesQuery(relationIds(destination), kind, extra, elements));
    fetchedAtByKind.set(kind, res.fetchedAt);
    const parsed = parsePlaces(kind, res.data);
    const inside = parsed.filter((p) => inBounds.safeParse({ lat: p.lat, lng: p.lng }).success);
    const kept = inside.filter((p) => !p.refs.some((ref) => claimed.has(ref)));
    for (const p of kept) for (const ref of p.refs) claimed.add(ref);
    report[kind] = {
      found: res.data.elements.length,
      merged: parsed.reduce((sum, p) => sum + p.refs.length - 1, 0),
      outOfBounds: parsed.length - inside.length,
      otherKind: inside.length - kept.length,
      withoutNeighborhood: 0,
      withWikidata: 0,
      withImage: 0,
    };
    raw.push(...kept);
  }

  const placeNeighborhood = raw.map((p) => findNeighborhood(located, p));
  const placeSlugs = assignSlugs(
    raw.map((p, i) => ({ refs: p.refs, name: p.name, qualifier: placeNeighborhood[i]?.name ?? null })),
    existingIds.places,
    reservedSlugs,
  );

  // 4. Wikidata + Commons
  let facts = new Map<string, WikidataFacts>();
  let wikidataFetchedAt: string | null = null;
  const qids = [...raw.flatMap((p) => (p.tags.wikidata ? [p.tags.wikidata] : [])), ...located.flatMap((s) => (s.wikidata ? [s.wikidata] : []))];
  if (qids.length) {
    log(`Wikidata + Commons (${new Set(qids).size} itens)`);
    ({ facts, fetchedAt: wikidataFetchedAt } = await fetchWikidata(fetcher, qids));
  }
  const factsFor = (qid: string | null | undefined) => (qid ? (facts.get(qid) ?? null) : null);

  const candidates: Partial<Record<CandidateKind, Candidate[]>> = {};
  raw.forEach((p, i) => {
    const neighborhood = placeNeighborhood[i] ?? null;
    const wikidata = factsFor(p.tags.wikidata);
    const kindReport = report[p.kind]!;
    if (!neighborhood) kindReport.withoutNeighborhood += 1;
    if (wikidata) kindReport.withWikidata += 1;
    if (wikidata?.image) kindReport.withImage += 1;
    const fetchedAt = fetchedAtByKind.get(p.kind)!;
    const candidate: Candidate = {
      id: placeSlugs.slugs[i]!,
      kind: p.kind,
      name: p.name,
      osm: p.refs[0]!,
      geo: { lat: round(p.lat, 6), lng: round(p.lng, 6) },
      neighborhood: neighborhood?.slug ?? null,
      // Outside every neighborhood (rural areas, islands): the nearest region center.
      region: neighborhood?.region ?? nearestRegion(destination, p),
      tags: p.tags,
      wikidata,
      sources: [
        ...p.refs.map((ref) => osmSource(ref, fetchedAt)),
        ...(wikidata && wikidataFetchedAt ? [wikidataSource(wikidata.id, wikidataFetchedAt)] : []),
      ],
    };
    CandidateSchema.parse(candidate);
    (candidates[p.kind] ??= []).push(candidate);
  });
  for (const list of Object.values(candidates)) list.sort(byId);
  for (const kind of kinds) candidates[kind] ??= [];

  const neighborhoods: NeighborhoodCandidate[] = located
    .map((s) => {
      const wikidata = factsFor(s.wikidata);
      return {
        id: s.slug,
        name: s.name,
        osm: s.osm,
        region: s.region,
        geo: labelPoint(s.feature),
        area_km2: areaKm2(s.feature),
        wikidata,
        sources: [
          osmSource(s.osm, shapesFetchedAt),
          ...(wikidata && wikidataFetchedAt ? [wikidataSource(wikidata.id, wikidataFetchedAt)] : []),
        ],
      };
    })
    .sort(byId);

  // 5. Climate per region
  let climate: ClimateMonth[] | null = null;
  if (options.climate) {
    climate = [];
    for (const region of regions) {
      log(`Clima: ${region.id} (Open-Meteo)`);
      const members = regionFeatures.get(region.id);
      climate.push(
        ...(await fetchClimate(fetcher, {
          region: region.id,
          at: members ? regionLabelPoint(members.map((m) => m.feature)) : destination.regions[region.id]!.center,
          sea: destination.seaPoint,
          timezone: destination.timezone,
          from: destination.climate.from,
          to: destination.climate.to,
          seaFrom: destination.climate.seaFrom,
        })),
      );
    }
  }

  return {
    neighborhoods,
    regions,
    candidates,
    climate,
    ids: { places: sortKeys(placeSlugs.map), neighborhoods: sortKeys(neighborhoodSlugs.map) },
    warnings,
    report,
  };
}

/** Also the priority order when one OSM object matches several kinds. */
export const ALL_KINDS = CandidateKind.options;

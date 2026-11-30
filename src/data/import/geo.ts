import {
  area,
  booleanPointInPolygon,
  centroid,
  featureCollection,
  point,
  pointOnFeature,
  pointToPolygonDistance,
  simplify,
  union,
} from "@turf/turf";
import type { Feature, MultiPolygon, Polygon, Position } from "geojson";
import osmtogeojson from "osmtogeojson";
import type { RegionId } from "../schemas";

export type Area = Feature<Polygon | MultiPolygon>;

export type NeighborhoodShape = {
  osm: string;
  name: string;
  wikidata: string | null;
  feature: Area;
};

/**
 * Places this close to a neighborhood (but outside every polygon) are assigned to it: coastal
 * beaches whose center falls in the sea (Moçambique: 1.04 km), piers, forts on islets.
 */
export const NEAREST_NEIGHBORHOOD_MAX_KM = 1.5;

/** Converts an Overpass `out geom` response of boundary relations into neighborhood shapes. */
export function parseNeighborhoodShapes(overpass: unknown): NeighborhoodShape[] {
  const geojson = osmtogeojson(overpass);
  const shapes: NeighborhoodShape[] = [];
  for (const feature of geojson.features) {
    const id = String(feature.id ?? "");
    const type = feature.geometry?.type;
    if (!id.startsWith("relation/") || (type !== "Polygon" && type !== "MultiPolygon")) continue;
    const tags = (feature.properties?.tags ?? {}) as Record<string, string>;
    if (!tags.name) continue;
    shapes.push({ osm: id, name: tags.name.trim(), wikidata: tags.wikidata ?? null, feature: feature as Area });
  }
  return shapes.sort((a, b) => Number(a.osm.split("/")[1]) - Number(b.osm.split("/")[1]));
}

/** A representative point that is guaranteed to be inside the shape (centroid when it is). */
export function labelPoint(feature: Area): { lat: number; lng: number } {
  const c = centroid(feature);
  const inside = booleanPointInPolygon(c, feature) ? c : pointOnFeature(feature);
  const [lng, lat] = inside.geometry.coordinates as [number, number];
  return { lat: round(lat, 5), lng: round(lng, 5) };
}

export const areaKm2 = (feature: Area) => round(area(feature) / 1_000_000, 2);

/** Finds the neighborhood containing the point, or the nearest one within the threshold. */
export function findNeighborhood<T extends { feature: Area }>(
  shapes: T[],
  at: { lat: number; lng: number },
  maxKm = NEAREST_NEIGHBORHOOD_MAX_KM,
): T | null {
  const p = point([at.lng, at.lat]);
  const containing = shapes.find((shape) => booleanPointInPolygon(p, shape.feature));
  if (containing) return containing;

  let best: { shape: T; km: number } | null = null;
  for (const shape of shapes) {
    const km = polygonDistanceKm(p, shape.feature);
    if (km <= maxKm && (!best || km < best.km)) best = { shape, km };
  }
  return best?.shape ?? null;
}

function polygonDistanceKm(p: Feature<import("geojson").Point>, feature: Area): number {
  const polygons: Feature<Polygon>[] =
    feature.geometry.type === "Polygon"
      ? [feature as Feature<Polygon>]
      : feature.geometry.coordinates.map((coordinates) => ({
          type: "Feature",
          properties: {},
          geometry: { type: "Polygon", coordinates },
        }));
  return Math.min(...polygons.map((polygon) => Math.max(0, pointToPolygonDistance(p, polygon, { units: "kilometers" }))));
}

/** Simplification tolerance in degrees (~50 m): enough for maps, keeps regions.json small. */
export const REGION_SIMPLIFY_TOLERANCE = 0.0005;

/**
 * Union of the neighborhoods of a region, reduced to the outer ring of its largest polygon
 * (the Region schema stores a single ring), simplified and rounded.
 */
export function regionRing(features: Area[]): [number, number][] {
  if (features.length === 0) throw new Error("região sem bairros");
  const merged = features.length === 1 ? features[0]! : union(featureCollection(features));
  if (!merged) throw new Error("união de bairros vazia");
  const simplified = simplify(merged, { tolerance: REGION_SIMPLIFY_TOLERANCE, highQuality: true });
  const polygons: Position[][][] =
    simplified.geometry.type === "Polygon" ? [simplified.geometry.coordinates] : simplified.geometry.coordinates;
  const largest = polygons
    .map((rings) => ({ ring: rings[0]!, size: area({ type: "Polygon", coordinates: [rings[0]!] }) }))
    .sort((a, b) => b.size - a.size)[0]!.ring;
  return largest.map(([lng, lat]) => [round(lng!, 5), round(lat!, 5)]);
}

export function regionLabelPoint(features: Area[]): { lat: number; lng: number } {
  const merged = features.length === 1 ? features[0]! : union(featureCollection(features));
  if (!merged) throw new Error("união de bairros vazia");
  return labelPoint(merged);
}


export function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

import { booleanPointInPolygon, point } from "@turf/turf";
import { describe, expect, it } from "vitest";
import neighborhoodsFixture from "./__fixtures__/overpass-neighborhoods.json";
import { areaKm2, findNeighborhood, labelPoint, parseNeighborhoodShapes, regionRing } from "./geo";

const shapes = parseNeighborhoodShapes(neighborhoodsFixture);
const lagoa = shapes.find((s) => s.name === "Lagoa da Conceição")!;
const barra = shapes.find((s) => s.name === "Barra da Lagoa")!;

describe("parseNeighborhoodShapes (real Overpass response)", () => {
  it("builds one polygon per boundary relation", () => {
    expect(shapes.map((s) => s.name).sort()).toEqual(["Barra da Lagoa", "Lagoa da Conceição"]);
    for (const s of shapes) {
      expect(s.osm).toMatch(/^relation\/\d+$/);
      expect(["Polygon", "MultiPolygon"]).toContain(s.feature.geometry.type);
    }
  });

  it("computes a plausible area", () => {
    expect(areaKm2(lagoa.feature)).toBeGreaterThan(5);
    expect(areaKm2(lagoa.feature)).toBeLessThan(100);
  });

  it("gives a label point inside the polygon", () => {
    const { lat, lng } = labelPoint(barra.feature);
    expect(booleanPointInPolygon(point([lng, lat]), barra.feature)).toBe(true);
  });
});

describe("findNeighborhood", () => {
  it("finds the polygon that contains the point (Praia da Joaquina is in Lagoa)", () => {
    expect(findNeighborhood(shapes, { lat: -27.634466, lng: -48.453201 })?.name).toBe("Lagoa da Conceição");
  });

  it("falls back to the nearest neighborhood within the threshold", () => {
    const { lat, lng } = labelPoint(barra.feature);
    const offshore = { lat, lng: lng + 0.05 }; // ~5 km east, in the sea
    expect(findNeighborhood(shapes, offshore)).toBeNull();
    expect(findNeighborhood(shapes, offshore, 50)?.name).toBe("Barra da Lagoa");
  });

  it("returns null far from every neighborhood", () => {
    expect(findNeighborhood(shapes, { lat: -27.9, lng: -48.6 })).toBeNull();
  });
});

describe("regionRing", () => {
  it("merges neighborhoods into one closed [lng, lat] ring", () => {
    const ring = regionRing([lagoa.feature, barra.feature]);
    expect(ring.length).toBeGreaterThanOrEqual(4);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    for (const [lng, lat] of ring) {
      expect(lng).toBeGreaterThan(-48.6);
      expect(lng).toBeLessThan(-48.3);
      expect(lat).toBeGreaterThan(-27.8);
      expect(lat).toBeLessThan(-27.4);
    }
  });

  it("fails loudly for an empty region", () => {
    expect(() => regionRing([])).toThrow();
  });
});

import { describe, expect, it } from "vitest";
import beachFixture from "./__fixtures__/overpass-beach.json";
import trailFixture from "./__fixtures__/overpass-trail.json";
import {
  buildNeighborhoodsQuery,
  buildPlacesQuery,
  compareRefs,
  isCompleteOverpassBody,
  mergeSameName,
  parsePlaces,
  pickTags,
  type OverpassResponse,
  type RawPlace,
} from "./overpass";

const raw = (overrides: Partial<RawPlace>): RawPlace => ({
  kind: "beach",
  name: "Praia Mole",
  refs: ["way/1"],
  lat: -27.6,
  lng: -48.43,
  tags: { natural: "beach" },
  ...overrides,
});

describe("queries", () => {
  it("searches inside the municipality area and returns centers", () => {
    const q = buildPlacesQuery(296561, "beach");
    expect(q).toContain("area(id:3600296561)->.a;");
    expect(q).toContain('nwr["natural"="beach"]["name"](area.a);');
    expect(q).toMatch(/out center tags;$/);
  });

  it("never includes motels in lodging", () => {
    expect(buildPlacesQuery(1, "lodging")).not.toContain("motel");
  });

  it("asks full geometry for neighborhood boundaries", () => {
    expect(buildNeighborhoodsQuery(296561, 10)).toContain('["admin_level"="10"];out geom;');
  });
});

describe("parsePlaces (real Overpass response)", () => {
  it("keeps named elements with a position, sorted by ref", () => {
    const places = parsePlaces("beach", beachFixture as unknown as OverpassResponse);
    expect(places.map((p) => p.name).sort()).toEqual(["Praia da Joaquina", "Praia do Campeche", "Praia dos Ingleses"]);
    const refs = places.map((p) => p.refs[0]!);
    expect([...refs].sort(compareRefs)).toEqual(refs);
    const joaquina = places.find((p) => p.name === "Praia da Joaquina")!;
    expect(joaquina.refs).toEqual(["relation/6455059"]);
    expect(joaquina.tags).toMatchObject({ natural: "beach", sport: "surfing", wikidata: "Q2457088" });
  });

  it("merges trail segments with the same name", () => {
    const response = trailFixture as unknown as OverpassResponse;
    const places = parsePlaces("trail", response);
    expect(places.length).toBeLessThan(response.elements.length);
    for (const p of places) expect(p.refs.length).toBeGreaterThanOrEqual(1);
    expect(places.reduce((sum, p) => sum + p.refs.length, 0)).toBe(response.elements.length);
  });

  it("skips elements without name or coordinates", () => {
    const places = parsePlaces("bar", {
      elements: [
        { type: "node", id: 1, lat: -27.6, lon: -48.5, tags: { amenity: "bar" } },
        { type: "way", id: 2, tags: { amenity: "bar", name: "Sem centro" } },
        { type: "node", id: 3, lat: -27.6, lon: -48.5, tags: { amenity: "bar", name: "  Bar do Zé " } },
      ],
    });
    expect(places).toEqual([expect.objectContaining({ name: "Bar do Zé", refs: ["node/3"] })]);
  });
});

describe("pickTags", () => {
  it("keeps only whitelisted, non-empty tags", () => {
    expect(pickTags({ name: "X", cuisine: "seafood", "addr:city": "Florianópolis", phone: " ", opening_hours: "Mo-Su 11:00-23:00" })).toEqual({
      cuisine: "seafood",
      opening_hours: "Mo-Su 11:00-23:00",
    });
  });
});

describe("mergeSameName", () => {
  it("does not merge same-name places that are far apart", () => {
    const merged = mergeSameName([raw({ name: "Trilha do Farol", refs: ["way/1"] }), raw({ name: "Trilha do Farol", refs: ["way/2"], lat: -27.8 })]);
    expect(merged).toHaveLength(2);
  });

  it("ignores accents and case when comparing names", () => {
    expect(mergeSameName([raw({ name: "Praia do Pântano" }), raw({ name: "praia do pantano", refs: ["way/2"] })])).toHaveLength(1);
  });

  it("prefers the real beach over a locality node as primary and for the position", () => {
    const [merged] = mergeSameName([
      raw({ refs: ["node/1434799697"], lat: -27.6, tags: { place: "neighbourhood" } }),
      raw({ refs: ["way/50"], lat: -27.605, tags: { natural: "beach", surface: "sand" } }),
    ]);
    expect(merged!.refs).toEqual(["way/50", "node/1434799697"]);
    expect(merged!.lat).toBe(-27.605);
    expect(merged!.tags).toEqual({ natural: "beach", surface: "sand" });
  });

  it("keeps a lone locality node", () => {
    const [only] = mergeSameName([raw({ refs: ["node/1"], tags: { place: "neighbourhood" } })]);
    expect(only!.tags.place).toBe("neighbourhood");
  });
});

describe("isCompleteOverpassBody", () => {
  it("rejects runtime-error remarks, HTML and missing elements", () => {
    expect(isCompleteOverpassBody('{"elements":[]}')).toBe(true);
    expect(isCompleteOverpassBody('{"elements":[],"remark":"runtime error: Query timed out"}')).toBe(false);
    expect(isCompleteOverpassBody("<html>504</html>")).toBe(false);
    expect(isCompleteOverpassBody('{"remark":"x"}')).toBe(false);
  });
});

describe("areaSet (one or several municipalities)", () => {
  it("keeps the single-municipality query byte for byte (caches and fixtures stay valid)", async () => {
    const { areaSet, areaId } = await import("./overpass");
    expect(areaSet(296561)).toBe(`area(id:${areaId(296561)})->.a;`);
    expect(areaSet([296561])).toBe(`area(id:${areaId(296561)})->.a;`);
  });

  it("unites several municipalities in one area", async () => {
    const { areaSet, areaId } = await import("./overpass");
    expect(areaSet([1, 2])).toBe(`(area(id:${areaId(1)});area(id:${areaId(2)});)->.a;`);
  });
});

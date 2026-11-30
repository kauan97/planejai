import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "../destinations";
import { Candidate, NeighborhoodCandidate, Region } from "../schemas";
import beachFixture from "./__fixtures__/overpass-beach.json";
import commonsFixture from "./__fixtures__/commons.json";
import neighborhoodsFixture from "./__fixtures__/overpass-neighborhoods.json";
import sparqlFixture from "./__fixtures__/wikidata-sparql.json";
import type { Fetcher } from "./http";
import { importDestination, type ImportOptions } from "./pipeline";

/** Routes requests to real recorded responses; everything not recorded is an empty Overpass result. */
const fakeFetcher: Fetcher = async (url, init) => {
  const json = (data: unknown) => ({ body: JSON.stringify(data), fetchedAt: "2026-11-06" });
  if (url.includes("query.wikidata.org")) return json(sparqlFixture);
  if (url.includes("commons.wikimedia.org")) return json(commonsFixture);
  const query = new URLSearchParams(init?.body ?? "").get("data") ?? "";
  if (query.includes('"admin_level"="10"')) return json(neighborhoodsFixture);
  if (query.includes('"natural"="beach"')) return json(beachFixture);
  if (query.includes('"tourism"~"^(viewpoint')) return json(beachFixture); // Joaquina is also tourism=attraction
  return json({ elements: [] });
};

const options = (overrides: Partial<ImportOptions> = {}): ImportOptions => ({
  destination: DESTINATIONS.florianopolis,
  fetcher: fakeFetcher,
  kinds: ["beach", "attraction"],
  existingIds: { places: {}, neighborhoods: {} },
  neighborhoodRegions: { "lagoa-da-conceicao": "lagoa", "barra-da-lagoa": "leste" },
  climate: false,
  log: () => {},
  ...overrides,
});

describe("importDestination", () => {
  it("produces schema-valid candidates, neighborhoods and regions", async () => {
    const result = await importDestination(options());
    for (const list of Object.values(result.candidates)) for (const c of list) Candidate.parse(c);
    for (const n of result.neighborhoods) NeighborhoodCandidate.parse(n);
    for (const r of result.regions) Region.parse(r);
    // Every region declared for the destination is present; only the ones with neighborhoods get a polygon.
    expect(result.regions.map((r) => r.id).sort()).toEqual(["centro", "continente", "lagoa", "leste", "norte", "sul"]);
    expect(result.regions.filter((r) => r.polygon).map((r) => r.id).sort()).toEqual(["lagoa", "leste"]);
  });

  it("assigns neighborhood, region and Wikidata facts (Praia da Joaquina)", async () => {
    const { candidates } = await importDestination(options());
    const joaquina = candidates.beach!.find((c) => c.id === "praia-da-joaquina")!;
    expect(joaquina).toMatchObject({ neighborhood: "lagoa-da-conceicao", region: "lagoa", osm: "relation/6455059" });
    expect(joaquina.wikidata?.wikipedia_url).toBe("https://pt.wikipedia.org/wiki/Praia_da_Joaquina");
    expect(joaquina.wikidata?.image?.file).toBe("Joaquina centro.JPG");
    expect(joaquina.sources.map((s) => s.type)).toEqual(["osm", "wikidata"]);
  });

  it("gives each OSM object to one kind only, by priority", async () => {
    const { candidates, report } = await importDestination(options());
    expect(candidates.attraction).toEqual([]);
    expect(report.attraction!.otherKind).toBe(candidates.beach!.length);
  });

  it("warns about neighborhoods missing from the region table and regions without neighborhoods", async () => {
    const { warnings, neighborhoods } = await importDestination(options({ neighborhoodRegions: { "lagoa-da-conceicao": "lagoa" } }));
    expect(warnings).toContain("bairro 'barra-da-lagoa' sem região em neighborhood-regions.json");
    expect(warnings).toContain("região 'norte' sem nenhum bairro");
    expect(neighborhoods.find((n) => n.id === "barra-da-lagoa")!.region).toBeNull();
  });

  it("keeps published slugs on re-import", async () => {
    const first = await importDestination(options());
    const renamed = { ...first.ids, places: Object.fromEntries(Object.entries(first.ids.places).map(([ref, slug]) => [ref, `${slug}-v1`])) };
    const second = await importDestination(options({ existingIds: renamed }));
    expect(second.candidates.beach!.every((c) => c.id.endsWith("-v1"))).toBe(true);
  });

  it("is deterministic", async () => {
    const [a, b] = await Promise.all([importDestination(options()), importDestination(options())]);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

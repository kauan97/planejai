import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { validate } from "./validate";

const source = { type: "osm", ref: "way/1", fetched_at: "2026-11-06" } as const;

const region = {
  id: "sul",
  name: "Sul",
  polygon: [
    [-48.5, -27.7],
    [-48.4, -27.7],
    [-48.4, -27.8],
  ],
  travel_minutes: {},
};

const neighborhood = {
  id: "pantano-do-sul",
  name: "Pântano do Sul",
  region: "sul",
  geo: { lat: -27.78, lng: -48.51 },
  affinity: { beach_quiet: 0.8 },
  lodging_base_score: 0.4,
  lodging_nightly_price: {},
  sources: [source],
};

function beach(overrides: Record<string, unknown> = {}) {
  return {
    id: "lagoinha-do-leste",
    kind: "beach",
    name: "Lagoinha do Leste",
    region: "sul",
    neighborhood: "pantano-do-sul",
    geo: { lat: -27.7766, lng: -48.4847 },
    affinity: { beach_quiet: 1, nature: 0.9 },
    categories: ["economico", "conforto", "luxo"],
    cost: { type: "free" },
    duration_minutes: { min: 240, typical: 360 },
    best_slots: ["morning"],
    opening_hours: null,
    seasonality: { peak_months: [12, 1, 2], closed_months: [] },
    constraints: {
      stroller: false,
      wheelchair: false,
      pet: true,
      min_kid_age: 8,
      requires_daylight: true,
      requires_car: false,
      dirt_road: false,
      access: "trail",
    },
    weather: { rain_ok: false, bad_wind_from: ["S", "SE"], needs_calm_sea: false },
    beach: { lifeguard: false, structure: "none", surf: true, balneability_points: [] },
    why_templates: ["Uma das praias mais preservadas da ilha, só acessível por trilha"],
    sources: [source],
    verification: "unverified",
    updated_at: "2026-11-06",
    ...overrides,
  };
}

let dir: string;

function writeDataset(places: Record<string, unknown[]>, extra: Record<string, unknown> = {}) {
  const files: Record<string, unknown> = {
    "regions.json": [region],
    "neighborhoods.json": [neighborhood],
    "rules.json": [],
    "prices.json": [],
    "events.json": [],
    "balneability.json": [],
    "climate.json": [],
    "ids.json": { places: {}, neighborhoods: {} },
    "neighborhood-regions.json": { "pantano-do-sul": "sul" },
    ...extra,
  };
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), JSON.stringify(content));
  }
  mkdirSync(join(dir, "places"), { recursive: true });
  for (const [kind, items] of Object.entries(places)) {
    writeFileSync(join(dir, "places", `${kind}.json`), JSON.stringify(items));
  }
}

const messages = () => validate(dir).map((i) => `${i.file}: ${i.message}`);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "planejai-data-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("validate", () => {
  it("accepts a consistent dataset", () => {
    writeDataset({ beach: [beach()] });
    expect(messages()).toEqual([]);
  });

  it("accepts the committed data/floripa", () => {
    expect(validate("data/floripa")).toEqual([]);
  });

  it("reports missing files and the missing places directory", () => {
    expect(messages()).toEqual(
      expect.arrayContaining(["regions.json: arquivo ausente", "places: diretório ausente"]),
    );
  });

  it("reports schema errors with the field path", () => {
    writeDataset({ beach: [beach({ id: "Lagoinha Do Leste" })] });
    expect(messages().some((m) => m.startsWith("places/beach.json: 0.id:"))).toBe(true);
  });

  it("rejects a place filed under the wrong kind", () => {
    writeDataset({ trail: [beach()] });
    expect(messages()).toContain("places/trail.json: lagoinha-do-leste: kind 'beach' no arquivo de 'trail'");
  });

  it("rejects duplicated place ids across files", () => {
    writeDataset({ beach: [beach(), beach()] });
    expect(messages()).toContain("places: id duplicado: lagoinha-do-leste");
  });

  it("rejects a place whose neighborhood does not exist", () => {
    writeDataset({ beach: [beach({ neighborhood: "campeche" })] });
    expect(messages()).toContain("places: lagoinha-do-leste: bairro 'campeche' não existe");
  });

  it("rejects a place whose region diverges from its neighborhood", () => {
    writeDataset({ beach: [beach({ region: "norte" })] });
    expect(messages()).toContain("places: lagoinha-do-leste: região 'norte' diverge da do bairro (sul)");
  });

  it("rejects typical duration below the minimum", () => {
    writeDataset({ beach: [beach({ duration_minutes: { min: 240, typical: 60 } })] });
    expect(messages()).toContain("places: lagoinha-do-leste: duração típica menor que a mínima");
  });

  it("rejects a neighborhood pointing to a region missing from regions.json", () => {
    writeDataset({ beach: [] }, { "regions.json": [] });
    expect(messages()).toContain("neighborhoods.json: pantano-do-sul: região 'sul' sem entrada em regions.json");
  });
});

describe("validate candidates/", () => {
  const neighborhoodCandidate = {
    id: "pantano-do-sul",
    name: "Pântano do Sul",
    osm: "relation/1",
    region: "sul",
    geo: { lat: -27.78, lng: -48.51 },
    area_km2: 10,
    wikidata: null,
    sources: [source],
  };
  const candidate = (overrides: Record<string, unknown> = {}) => ({
    id: "praia-do-pantano-do-sul",
    kind: "beach",
    name: "Praia do Pântano do Sul",
    osm: "way/2",
    geo: { lat: -27.78, lng: -48.51 },
    neighborhood: "pantano-do-sul",
    region: "sul",
    tags: { natural: "beach" },
    wikidata: null,
    sources: [source],
    ...overrides,
  });
  const ids = { places: { "way/2": "praia-do-pantano-do-sul" }, neighborhoods: { "relation/1": "pantano-do-sul" } };

  function writeCandidates(beaches: unknown[], neighborhoods: unknown[] = [neighborhoodCandidate]) {
    writeDataset({ beach: [] }, { "ids.json": ids });
    mkdirSync(join(dir, "candidates"), { recursive: true });
    writeFileSync(join(dir, "candidates", "neighborhoods.json"), JSON.stringify(neighborhoods));
    writeFileSync(join(dir, "candidates", "beach.json"), JSON.stringify(beaches));
  }

  it("accepts consistent candidates", () => {
    writeCandidates([candidate()]);
    expect(messages()).toEqual([]);
  });

  it("rejects two shown drafts with the same name (they would compete in search)", () => {
    writeCandidates([candidate(), candidate({ id: "praia-do-pantano-do-sul-2", osm: "way/3" })]);
    const draft = (id: string, skip: { reason: string } | null = null) => ({
      id, kind: "beach", display_name: "Praia do Pântano do Sul", skip, affinity: {}, categories: ["economico"],
      duration_minutes: { min: 60, typical: 120 }, best_slots: ["morning"],
      constraints: { stroller: null, wheelchair: null, pet: null, min_kid_age: null, requires_daylight: null, requires_car: null, dirt_road: null, access: null },
      weather: { rain_ok: false, needs_calm_sea: null, bad_wind_from: [] }, why_templates: ["Praia de pescadores no sul."], description: null,
      facts: {}, review_notes: [], verification: "ai_extracted", sources: [source], updated_at: "2026-11-09",
    });
    mkdirSync(join(dir, "drafts"), { recursive: true });
    writeFileSync(join(dir, "drafts", "beach.json"), JSON.stringify([draft("praia-do-pantano-do-sul"), draft("praia-do-pantano-do-sul-2")]));
    expect(messages()).toContain('drafts/beach.json: praia-do-pantano-do-sul-2: mesmo nome de praia-do-pantano-do-sul ("Praia do Pântano do Sul")');
    writeFileSync(join(dir, "drafts", "beach.json"), JSON.stringify([draft("praia-do-pantano-do-sul"), draft("praia-do-pantano-do-sul-2", { reason: "Duplicata." })]));
    expect(messages().filter((m) => m.startsWith("drafts/"))).toEqual([]);
  });

  it("rejects a candidate whose slug is not in ids.json", () => {
    writeCandidates([candidate({ id: "outra-praia" })]);
    expect(messages()).toContain("candidates/beach.json: outra-praia: slug fora de ids.json");
  });

  it("rejects a candidate with an unknown neighborhood or a diverging region", () => {
    writeCandidates([candidate({ neighborhood: "campeche" })]);
    expect(messages()).toContain("candidates/beach.json: praia-do-pantano-do-sul: bairro 'campeche' não existe em candidates/neighborhoods.json");
    writeCandidates([candidate({ region: "norte" })]);
    expect(messages()).toContain("candidates/beach.json: praia-do-pantano-do-sul: região 'norte' diverge da do bairro");
  });

  it("accepts a candidate without neighborhood (to be fixed in enrichment)", () => {
    writeCandidates([candidate({ neighborhood: null, region: null })]);
    expect(messages()).toEqual([]);
  });

  it("rejects a curated cuisine without a page, with a number in the reason, or for a place we do not have", () => {
    writeCandidates([candidate()]);
    const write = (over: object) =>
      writeFileSync(join(dir, "cuisine-curated.json"), JSON.stringify([{ id: "praia-do-pantano-do-sul", cuisine: "seafood", why: "Frutos do mar com vista.", sources: [{ type: "manual", ref: "https://example.com/casa", fetched_at: "2026-12-13" }], ...over }]));
    write({});
    expect(messages()).toEqual([]);
    write({ id: "casa-inventada" });
    expect(messages()).toContain("cuisine-curated.json: casa-inventada: não existe nos dados (OSM, Overture ou picks)");
    write({ why: "Prato por R$ 80." });
    expect(messages().some((m) => m.startsWith("cuisine-curated.json"))).toBe(true);
    write({ sources: [{ type: "manual", ref: "ouvi dizer", fetched_at: "2026-12-13" }] });
    expect(messages().some((m) => m.startsWith("cuisine-curated.json"))).toBe(true);
  });

  it("outside-town.json: a place of ours across the municipal line, with a source (16/12/2026)", () => {
    writeCandidates([candidate()]);
    const write = (over: object) =>
      writeFileSync(join(dir, "outside-town.json"), JSON.stringify([{ id: "praia-do-pantano-do-sul", municipio: "Itajaí", fonte: { url: "https://www.openstreetmap.org/", label: "OpenStreetMap" }, verificadoEm: "2026-12-16", ...over }]));
    write({});
    expect(messages()).toEqual([]);
    write({ id: "casa-inventada" });
    expect(messages()).toContain("outside-town.json: casa-inventada: lugar fora do município que não existe nos dados");
    write({ fonte: { url: "ouvi dizer", label: "x" } });
    expect(messages().some((m) => m.startsWith("outside-town.json"))).toBe(true);
  });

  it("rejects a candidate filed under the wrong kind", () => {
    writeCandidates([candidate({ kind: "trail" })]);
    expect(messages()).toContain("candidates/beach.json: praia-do-pantano-do-sul: kind 'trail' no arquivo de 'beach'");
  });
});

describe("nearest region", () => {
  it("assigns rural places to the closest declared region center", async () => {
    const { DESTINATIONS, nearestRegion } = await import("../data/destinations");
    // Morro da Igreja area, southeast of Urubici's downtown.
    expect(nearestRegion(DESTINATIONS.urubici, { lat: -28.11, lng: -49.48 })).toBe("leste");
    expect(nearestRegion(DESTINATIONS.urubici, { lat: -28.016, lng: -49.592 })).toBe("centro");
  });
});

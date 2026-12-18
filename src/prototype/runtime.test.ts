import { PREVIEW_PHOTO_OVERRIDES } from "./preview-photos";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DESTINATION_IDS, DESTINATIONS, LISTED_IDS, type DestinationId } from "../data/destinations";
import { buildExtras, extrasPath, serializeExtras, assetName, buildOriginsRuntime, ORIGIN_SHARDS_DIR, originIndex, shardOrigins, buildRuntime, climateSummary, destinationPreview, PREVIEW_PICKS, manifestSource, PREVIEW_PATH, previewSource, ORIGINS_RUNTIME_PATH, placeCount, PUBLIC_DATA_DIR, RuntimeData, RuntimeOrigins, runtimePath, serializeOrigins, serializeRuntime, buildSpanish, serializeSpanish, spanishPath } from "./runtime";

const fresh = Object.fromEntries(DESTINATION_IDS.map((id) => [id, serializeRuntime(buildRuntime(DESTINATIONS[id]))]));
const freshExtras = Object.fromEntries(DESTINATION_IDS.map((id) => [id, serializeExtras(buildExtras(DESTINATIONS[id]))]));
const extrasAssets = Object.fromEntries(DESTINATION_IDS.map((id) => [id, assetName(`${id}-busca`, freshExtras[id]!)]));
const freshEs = Object.fromEntries(DESTINATION_IDS.map((id) => [id, serializeSpanish(buildSpanish(DESTINATIONS[id], RuntimeData.parse(JSON.parse(fresh[id]!))))]));
const esAssets = Object.fromEntries(DESTINATION_IDS.map((id) => [id, assetName(`${id}-es`, freshEs[id]!)]));
const freshOrigins = serializeOrigins(buildOriginsRuntime());
const fullOrigins = RuntimeOrigins.parse(JSON.parse(freshOrigins));
const indexText = serializeOrigins(originIndex(fullOrigins));
const shardTexts = Object.entries(shardOrigins(fullOrigins)).map(([key, shard]) => [key, serializeOrigins(shard)] as const);
const originAssets = { index: assetName("origens", indexText), shards: Object.fromEntries(shardTexts.map(([key, text]) => [key, assetName(key, text)])) };

describe("runtime files (run npm run data:runtime when these fail)", () => {
  it.each(DESTINATION_IDS)("%s is up to date with data/", (id) => {
    expect(readFileSync(runtimePath(id), "utf8")).toBe(fresh[id]);
  });

  it.each(DESTINATION_IDS)("%s: Spanish file up to date, also as a hashed static asset (stage E2)", (id) => {
    expect(readFileSync(spanishPath(id), "utf8")).toBe(freshEs[id]);
    expect(readFileSync(join(PUBLIC_DATA_DIR, esAssets[id]!), "utf8")).toBe(freshEs[id]);
  });

  it.each(DESTINATION_IDS)("%s matches the runtime schema", (id) => {
    expect(RuntimeData.safeParse(JSON.parse(fresh[id]!)).success).toBe(true);
  });

  it("publishes the same bytes as a hashed static asset, listed in the manifest", () => {
    const assets = Object.fromEntries(DESTINATION_IDS.map((id) => [id, assetName(id, fresh[id]!)]));
    const counts = Object.fromEntries(DESTINATION_IDS.map((id) => [id, placeCount(JSON.parse(fresh[id]!) as RuntimeData)]));
    const climate = Object.fromEntries(DESTINATION_IDS.map((id) => [id, climateSummary(JSON.parse(fresh[id]!) as RuntimeData)]));
    expect(readFileSync("src/prototype/runtime/manifest.ts", "utf8")).toBe(manifestSource(assets, counts, originAssets, extrasAssets, climate, esAssets));
    for (const [id, name] of Object.entries(assets)) {
      const path = join(PUBLIC_DATA_DIR, name);
      expect(existsSync(path)).toBe(true);
      expect(readFileSync(path, "utf8")).toBe(fresh[id]);
    }
  });

  it("destination preview photos are up to date (landscape unless a preview-only override, 960 px, with credit)", () => {
    const previews = Object.fromEntries(DESTINATION_IDS.map((id) => [id, destinationPreview(JSON.parse(fresh[id]!) as RuntimeData, PREVIEW_PICKS[id], PREVIEW_PHOTO_OVERRIDES[id])]));
    expect(readFileSync(PREVIEW_PATH, "utf8")).toBe(previewSource(previews));
    for (const [id, list] of Object.entries(previews)) {
      // A city still being curated (listed: false) may not have its photos yet.
      if (LISTED_IDS.includes(id as DestinationId)) expect(list.length).toBeGreaterThan(0);
      for (const p of list) {
        expect(p.url).toMatch(/\/960px-|[?&]w=960\b|-960\.webp$/); // Commons thumbnail or Unsplash sized URL
        expect(p.author.length).toBeGreaterThan(0);
        const override = Object.values(PREVIEW_PHOTO_OVERRIDES[id] ?? {}).some((o) => o.url === p.url);
        if (!override) expect(p.width).toBeGreaterThan(p.height);
        else expect(existsSync(join("public", p.url))).toBe(true);
      }
      // Never the same picture twice (two places can share a Commons file).
      expect(new Set(list.map((p) => p.page_url)).size).toBe(list.length);
    }
  });

  it("every hand-picked postcard still has a landscape photo (a pick that vanishes is caught, not skipped)", () => {
    for (const [id, picks] of Object.entries(PREVIEW_PICKS)) {
      const names = destinationPreview(JSON.parse(fresh[id]!) as RuntimeData, picks).length;
      expect(names, id).toBe(Math.min(picks.length, 5));
    }
  });

  it.each(DESTINATION_IDS)("%s search-only places (Overture) are up to date and published", (id) => {
    expect(readFileSync(extrasPath(id), "utf8")).toBe(freshExtras[id]);
    expect(readFileSync(join(PUBLIC_DATA_DIR, extrasAssets[id]!), "utf8")).toBe(freshExtras[id]);
  });

  it("origins are up to date with data/br and published as an index plus one hashed shard per state", () => {
    expect(readFileSync(ORIGINS_RUNTIME_PATH, "utf8")).toBe(freshOrigins);
    expect(fullOrigins.origins.length).toBeGreaterThan(5500);
    expect(readFileSync(join(PUBLIC_DATA_DIR, originAssets.index), "utf8")).toBe(indexText);
    for (const [key, text] of shardTexts) expect(readFileSync(join(PUBLIC_DATA_DIR, ORIGIN_SHARDS_DIR, originAssets.shards[key]!), "utf8")).toBe(text);
    // 27 states + abroad, and every shard keeps only the airports its origins use.
    expect(shardTexts.map(([key]) => key)).toHaveLength(28);
  });
});

describe("search-only places from Foursquare (05/12/2026)", () => {
  it("never reuse an id of a place we already have", async () => {
    const { readFileSync } = await import("node:fs");
    for (const id of ["florianopolis", "balneario-camboriu", "bombinhas", "urubici"]) {
      const main = JSON.parse(readFileSync(`src/prototype/runtime/${id}.json`, "utf8")) as { places: Record<string, { id: string }[]> };
      const ids = new Set(Object.values(main.places).flat().map((p) => p.id));
      const extras = JSON.parse(readFileSync(`src/prototype/runtime/${id}-busca.json`, "utf8")) as { places: [string][] };
      const clash = extras.places.map((p) => p[0]).filter((x) => ids.has(x));
      expect(clash).toEqual([]);
      expect(new Set(extras.places.map((p) => p[0])).size).toBe(extras.places.length);
    }
  });
});

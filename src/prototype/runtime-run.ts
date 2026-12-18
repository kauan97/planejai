import { PREVIEW_PHOTO_OVERRIDES } from "./preview-photos";
/**
 * Writes, for every destination (see runtime.ts):
 * - src/prototype/runtime/<id>.json, read by the server loader and the tests;
 * - public/dados/<id>-<hash>.json, the same bytes as a static asset for the browser. The content
 *   hash in the name lets browsers cache it forever: new data, new name;
 * - src/prototype/runtime/manifest.ts, the current asset path of each destination;
 * - the same pair for the origins (data/br): runtime/origins.json and /dados/origens-<hash>.json.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DESTINATION_IDS, DESTINATIONS } from "../data/destinations";
import { assetName, buildExtras, extrasPath, serializeExtras, buildOriginsRuntime, ORIGIN_SHARDS_DIR, originIndex, shardOrigins, buildRuntime, climateSummary, destinationPreview, PREVIEW_PICKS, manifestSource, PREVIEW_PATH, previewSource, ORIGINS_RUNTIME_PATH, placeCount, PUBLIC_DATA_DIR, runtimePath, serializeOrigins, serializeRuntime, buildSpanish, serializeSpanish, spanishPath } from "./runtime";

mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
const assets: Record<string, string> = {};
const counts: Record<string, number> = {};
const climate: Record<string, ReturnType<typeof climateSummary>> = {};
const extras: Record<string, string> = {};
const previews: Record<string, ReturnType<typeof destinationPreview>> = {};
const spanish: Record<string, string> = {};
for (const id of DESTINATION_IDS) {
  const data = buildRuntime(DESTINATIONS[id]);
  const text = serializeRuntime(data);
  counts[id] = placeCount(data);
  climate[id] = climateSummary(data);
  previews[id] = destinationPreview(data, PREVIEW_PICKS[id], PREVIEW_PHOTO_OVERRIDES[id]);
  writeFileSync(runtimePath(id), text);
  const name = assetName(id, text);
  const extrasText = serializeExtras(buildExtras(DESTINATIONS[id]));
  writeFileSync(extrasPath(id), extrasText);
  const extrasName = assetName(`${id}-busca`, extrasText);
  const esText = serializeSpanish(buildSpanish(DESTINATIONS[id], data));
  writeFileSync(spanishPath(id), esText);
  const esName = assetName(`${id}-es`, esText);
  for (const old of readdirSync(PUBLIC_DATA_DIR).filter((f) => f.startsWith(`${id}-`) && f !== name && f !== extrasName && f !== esName)) rmSync(join(PUBLIC_DATA_DIR, old));
  writeFileSync(join(PUBLIC_DATA_DIR, esName), esText);
  spanish[id] = esName;
  writeFileSync(join(PUBLIC_DATA_DIR, name), text);
  writeFileSync(join(PUBLIC_DATA_DIR, extrasName), extrasText);
  assets[id] = name;
  extras[id] = extrasName;
  console.log(`${DESTINATIONS[id].name}: ${(text.length / 1024).toFixed(0)} KB em ${runtimePath(id)} e /dados/${name}`);
}
const full = buildOriginsRuntime();
const originsText = serializeOrigins(full);
writeFileSync(ORIGINS_RUNTIME_PATH, originsText);
const indexText = serializeOrigins(originIndex(full));
const indexName = assetName("origens", indexText);
for (const old of readdirSync(PUBLIC_DATA_DIR).filter((f) => f.startsWith("origens-") && f !== indexName)) rmSync(join(PUBLIC_DATA_DIR, old));
writeFileSync(join(PUBLIC_DATA_DIR, indexName), indexText);
const shardDir = join(PUBLIC_DATA_DIR, ORIGIN_SHARDS_DIR);
rmSync(shardDir, { recursive: true, force: true });
mkdirSync(shardDir, { recursive: true });
const shardNames: Record<string, string> = {};
for (const [key, shard] of Object.entries(shardOrigins(full))) {
  const text = serializeOrigins(shard);
  shardNames[key] = assetName(key, text);
  writeFileSync(join(shardDir, shardNames[key]), text);
}
console.log(`Origens: índice de ${(indexText.length / 1024).toFixed(0)} KB em /dados/${indexName} e ${Object.keys(shardNames).length} arquivos por estado em /dados/${ORIGIN_SHARDS_DIR}/`);
writeFileSync("src/prototype/runtime/manifest.ts", manifestSource(assets, counts, { index: indexName, shards: shardNames }, extras, climate, spanish));
writeFileSync(PREVIEW_PATH, previewSource(previews));

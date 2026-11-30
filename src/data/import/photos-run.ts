/**
 * Picks the best Commons photo for each beach, trail and attraction of a destination.
 *
 *   npm run data:photos -- --dest=florianopolis
 *   npm run data:photos -- --dest=florianopolis --refresh   # ignore the HTTP cache
 *
 * Reads candidates/*.json and photo-overrides.json, writes photos.json. Deterministic with the cache.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { DESTINATIONS, isDestinationId } from "../destinations";
import { Candidate, CANDIDATES_DIR, PhotoOverrides } from "../schemas";
import { createFetcher } from "./http";
import { PHOTO_KINDS, pickPhotos } from "./photos";

const { values } = parseArgs({
  options: { dest: { type: "string", default: "florianopolis" }, refresh: { type: "boolean", default: false } },
});

async function main() {
  if (!isDestinationId(values.dest)) throw new Error(`destino desconhecido: ${values.dest}`);
  const dir = DESTINATIONS[values.dest].dataDir;
  const places = PHOTO_KINDS.flatMap((kind) => {
    const path = join(dir, CANDIDATES_DIR, `${kind}.json`);
    return existsSync(path) ? Candidate.array().parse(JSON.parse(readFileSync(path, "utf8"))) : [];
  });
  const overridesPath = join(dir, "photo-overrides.json");
  const overrides = existsSync(overridesPath) ? PhotoOverrides.parse(JSON.parse(readFileSync(overridesPath, "utf8"))) : {};
  const fetcher = createFetcher({ cacheDir: ".cache/http", refresh: values.refresh, log: (m) => console.log(m) });
  const photos = await pickPhotos(fetcher, places, overrides, (m) => console.log(m));
  writeFileSync(join(dir, "photos.json"), `${JSON.stringify(photos, null, 2)}\n`);
  const list = Object.values(photos);
  console.log(`${list.length} de ${places.length} lugares com foto (${list.filter((p) => p.quality).length} com selo de qualidade do Commons)`);
}

main().catch((error: unknown) => {
  console.error(`✗ ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
  process.exit(1);
});

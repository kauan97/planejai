/**
 * Imports a destination from OpenStreetMap, Wikidata/Commons and the climate history (NASA POWER + NOAA OISST).
 *
 *   npm run data:import                         # everything, Florianópolis
 *   npm run data:import -- --only=beach,trail   # some place kinds (others keep their files)
 *   npm run data:import -- --no-climate         # skip the climate history
 *   npm run data:import -- --refresh            # ignore the HTTP cache in .cache/http
 *   npm run data:import -- --dest=florianopolis
 *
 * Idempotent: with the same cached responses the output is byte-for-byte identical.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { DESTINATIONS, isDestinationId } from "../destinations";
import { CANDIDATES_DIR, CandidateKind, IdMap, NEIGHBORHOOD_CANDIDATES_FILE, NeighborhoodRegions, SlugRenames } from "../schemas";
import { validate } from "../validate";
import { createFetcher } from "./http";
import { ALL_KINDS, importDestination } from "./pipeline";
import { applyGeoFixes, readGeoFixes } from "./fix-geo";

const { values } = parseArgs({
  options: {
    dest: { type: "string", default: "florianopolis" },
    only: { type: "string" },
    refresh: { type: "boolean", default: false },
    "no-climate": { type: "boolean", default: false },
  },
});

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

const writeJson = (path: string, data: unknown) => writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);

async function main() {
  if (!isDestinationId(values.dest)) fail(`destino desconhecido: ${values.dest}`);
  const destination = DESTINATIONS[values.dest];

  const kinds = values.only
    ? values.only.split(",").map((k) => {
        const parsed = CandidateKind.safeParse(k.trim());
        if (!parsed.success) fail(`tipo desconhecido: '${k}'. Válidos: ${ALL_KINDS.join(", ")}`);
        return parsed.data;
      })
    : ALL_KINDS;

  const dir = destination.dataDir;
  const idsPath = join(dir, "ids.json");
  const regionsMapPath = join(dir, "neighborhood-regions.json");
  if (!existsSync(regionsMapPath)) fail(`${regionsMapPath} não existe; crie a tabela bairro → região`);

  const started = Date.now();
  const result = await importDestination({
    destination,
    fetcher: createFetcher({
      cacheDir: ".cache/http",
      refresh: values.refresh,
      log: (m) => console.log(m),
    }),
    kinds,
    existingIds: existsSync(idsPath) ? IdMap.parse(JSON.parse(readFileSync(idsPath, "utf8"))) : { places: {}, neighborhoods: {} },
    reservedSlugs: existsSync(join(dir, "slug-renames.json")) ? SlugRenames.parse(JSON.parse(readFileSync(join(dir, "slug-renames.json"), "utf8"))).map((r) => r.from) : [],
    neighborhoodRegions: NeighborhoodRegions.parse(JSON.parse(readFileSync(regionsMapPath, "utf8"))),
    climate: !values["no-climate"],
    log: (m) => console.log(m),
  });

  const candidatesDir = join(dir, CANDIDATES_DIR);
  mkdirSync(candidatesDir, { recursive: true });
  writeJson(join(candidatesDir, NEIGHBORHOOD_CANDIDATES_FILE), result.neighborhoods);
  // Places mapped as areas/lines keep the point on their own shape (fix-geo.ts, geo-fixes.json).
  const geoFixes = readGeoFixes(dir);
  for (const [kind, list] of Object.entries(result.candidates)) writeJson(join(candidatesDir, `${kind}.json`), applyGeoFixes(list as { id: string; geo: { lat: number; lng: number } }[], geoFixes));
  writeJson(join(dir, "regions.json"), result.regions);
  if (result.climate) writeJson(join(dir, "climate.json"), result.climate);
  writeJson(idsPath, result.ids);

  console.log("\nResumo");
  console.table(result.report);
  console.log(`${result.neighborhoods.length} bairros, ${result.regions.length} regiões, ${result.climate?.length ?? "—"} meses de clima`);
  if (result.warnings.length) console.log(`${result.warnings.length} aviso(s) acima (!)`);
  console.log(`Tempo: ${((Date.now() - started) / 1000).toFixed(1)} s`);

  const issues = validate(dir);
  if (issues.length) {
    for (const i of issues) console.error(`✗ ${i.file} — ${i.message}`);
    fail(`${issues.length} problema(s) de validação`);
  }
  console.log(`OK: ${dir} válido.`);
}

main().catch((error: unknown) => fail(error instanceof Error ? (error.stack ?? error.message) : String(error)));

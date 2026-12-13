/**
 * npm run data:overture -- --dest=<id> [--release=2026-11-18.0] [--refresh]
 *
 * Reads Overture Maps Places (public GeoParquet on S3, no key, no cost) inside the destination's
 * search box with DuckDB, caches the rows in .cache/overture/<release>/<dest>.json (reruns are
 * identical and offline), drops what OSM already has and writes data/<dest>/overture.json.
 * DuckDB is a dev dependency only: nothing of this runs in the app.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DuckDBInstance } from "@duckdb/node-api";
import { DESTINATIONS, DESTINATION_IDS, type DestinationId } from "../destinations";
import { CANDIDATES_DIR, OVERTURE_FILE, OVERTURE_IDS_FILE, OvertureFile } from "../schemas";
import { cachedRows } from "./box-cache";
import { buildOverturePlaces, selectRows, type KnownPlace, type OvertureRow } from "./overture";
import { sortKeys } from "./slugs";

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const dest = arg("dest") as DestinationId | undefined;
if (!dest || !DESTINATION_IDS.includes(dest)) throw new Error(`use --dest=${DESTINATION_IDS.join("|")}`);
const config = DESTINATIONS[dest];
const dir = config.dataDir;

const db = await (await DuckDBInstance.create(":memory:")).connect();
await db.run("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';");
const BUCKET = "s3://overturemaps-us-west-2/release";

async function latestRelease(): Promise<string> {
  const reader = await db.runAndReadAll(`SELECT DISTINCT regexp_extract(file, 'release/([^/]+)/', 1) r FROM glob('${BUCKET}/*/theme=places/type=place/*') ORDER BY r DESC LIMIT 1`);
  return String(reader.getRowObjects()[0]!.r);
}

const release = arg("release") ?? (await latestRelease());
const cacheDir = join(".cache", "overture", release);
const cachePath = join(cacheDir, `${dest}.json`);
const cached = existsSync(cachePath) && !process.argv.includes("--refresh") ? cachedRows<OvertureRow>(JSON.parse(readFileSync(cachePath, "utf8")), config.searchBox) : null;
let rows: OvertureRow[];
if (cached) {
  rows = cached;
} else {
  const [w, s, e, n] = config.searchBox;
  const reader = await db.runAndReadAll(`
    SELECT id, names.primary AS name, basic_category AS category, confidence, operating_status AS status,
      (bbox.ymin + bbox.ymax) / 2 AS lat, (bbox.xmin + bbox.xmax) / 2 AS lng,
      addresses[1].locality AS locality, websites[1] AS website, phones[1] AS phone
    FROM read_parquet('${BUCKET}/${release}/theme=places/type=place/*', hive_partitioning=1)
    WHERE bbox.xmin > ${w} AND bbox.xmax < ${e} AND bbox.ymin > ${s} AND bbox.ymax < ${n}
    ORDER BY id`);
  rows = reader.getRowObjects().map((r) => ({
    id: String(r.id),
    name: r.name === null ? null : String(r.name),
    category: r.category === null ? null : String(r.category),
    confidence: Number(r.confidence ?? 0),
    status: r.status === null ? null : String(r.status),
    lat: Number(r.lat),
    lng: Number(r.lng),
    locality: r.locality === null ? null : String(r.locality),
    website: r.website === null ? null : String(r.website),
    phone: r.phone === null ? null : String(r.phone),
  }));
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cachePath, JSON.stringify({ box: config.searchBox, rows }));
}

// What OSM already has (every kind we import from Overture), to drop duplicates.
const known: KnownPlace[] = ["restaurant", "bar", "lodging"].flatMap((kind) => {
  const file = join(dir, CANDIDATES_DIR, `${kind}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as KnownPlace[]) : [];
});
// Overture slugs live in their own map (ids.json only takes OSM refs); every OSM slug, and every
// slug renamed away, is taken, so an Overture place never gets an existing URL.
const osmIds = JSON.parse(readFileSync(join(dir, "ids.json"), "utf8")) as { places: Record<string, string>; neighborhoods: Record<string, string> };
const renamesPath = join(dir, "slug-renames.json");
const renamed = existsSync(renamesPath) ? (JSON.parse(readFileSync(renamesPath, "utf8")) as { from: string }[]).map((r) => r.from) : [];
const idsPath = join(dir, OVERTURE_IDS_FILE);
const ids = existsSync(idsPath) ? (JSON.parse(readFileSync(idsPath, "utf8")) as Record<string, string>) : {};
const reserved = [...Object.values(osmIds.places), ...Object.values(osmIds.neighborhoods), ...renamed];

const selected = selectRows(rows, known, config.searchTowns);
const built = buildOverturePlaces(config, selected, ids, reserved);
const file = OvertureFile.parse({
  release,
  sources: [{ type: "overture", ref: `${BUCKET}/${release}/theme=places (CDLA-Permissive-2.0, © Overture Maps Foundation)`, fetched_at: release.slice(0, 10) }],
  places: built.places,
});
writeFileSync(join(dir, OVERTURE_FILE), `${JSON.stringify(file, null, 2)}\n`);
writeFileSync(idsPath, `${JSON.stringify(sortKeys(built.ids), null, 2)}\n`);
const byKind = built.places.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.kind]: (acc[p.kind] ?? 0) + 1 }), {});
console.log(`${config.name}: ${rows.length} lugares do Overture na área, ${selected.length} novos (fora do OSM, confiança ≥ 0,7, abertos): ${Object.entries(byKind).map(([k, n]) => `${k} ${n}`).join(", ")}. Release ${release}.`);

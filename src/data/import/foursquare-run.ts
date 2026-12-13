/**
 * npm run data:foursquare [-- --release=2026-11-17] [--refresh]
 *
 * Reads Foursquare OS Places (Apache 2.0, gated on Hugging Face: HF_TOKEN in .env.local, never in git)
 * with DuckDB, once for the box around every destination (the parquet row groups carry latitude stats,
 * so DuckDB skips the rest of the world), caches the rows and their box in .cache/foursquare/<release>/rows.json
 * (reruns are offline and identical; a destination outside the cached box triggers a new query) and writes data/<dest>/foursquare.json per destination.
 * A separate file on purpose: the Apache data never mixes into the OSM-derived (ODbL) candidates.
 * DuckDB is a dev dependency only: nothing of this runs in the app.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DuckDBInstance } from "@duckdb/node-api";
import { DESTINATIONS, DESTINATION_IDS } from "../destinations";
import { CANDIDATES_DIR, FOURSQUARE_FILE, FoursquareFile, OVERTURE_FILE, OvertureFile } from "../schemas";
import { boxAround, cachedRows } from "./box-cache";
import { buildFoursquareFile, type FsqRow } from "./foursquare";

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const release = arg("release") ?? "2026-11-17";
const DATASET = "hf://datasets/foursquare/fsq-os-places";
const cacheDir = join(".cache", "foursquare", release);
const cachePath = join(cacheDir, "rows.json");

const box = boxAround(DESTINATION_IDS.map((id) => DESTINATIONS[id].searchBox));
const cached = existsSync(cachePath) && !process.argv.includes("--refresh") ? cachedRows<FsqRow>(JSON.parse(readFileSync(cachePath, "utf8")), box) : null;
let rows: FsqRow[];
if (cached) {
  rows = cached;
} else {
  const env = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
  const token = process.env.HF_TOKEN ?? env.match(/^HF_TOKEN=(.+)$/m)?.[1]?.trim();
  if (!token) throw new Error("HF_TOKEN ausente: crie um token de leitura no Hugging Face e ponha em .env.local");
  const [w, s, e, n] = box;
  const db = await (await DuckDBInstance.create(":memory:")).connect();
  await db.run(`INSTALL httpfs; LOAD httpfs; CREATE SECRET hf (TYPE HUGGINGFACE, TOKEN '${token.replace(/'/g, "")}');`);
  const reader = await db.runAndReadAll(`
    SELECT fsq_place_id AS id, name, latitude AS lat, longitude AS lng, locality, date_closed AS closed, date_refreshed AS refreshed,
      website, fsq_category_labels AS categories
    FROM read_parquet('${DATASET}/release/dt=${release}/places/parquet/*.parquet')
    WHERE latitude BETWEEN ${s} AND ${n} AND longitude BETWEEN ${w} AND ${e} AND country = 'BR'
    ORDER BY id`);
  rows = reader.getRowObjects().map((r) => ({
    id: String(r.id),
    name: r.name === null ? null : String(r.name),
    lat: Number(r.lat),
    lng: Number(r.lng),
    locality: r.locality === null ? null : String(r.locality),
    closed: r.closed === null ? null : String(r.closed),
    refreshed: r.refreshed === null ? null : String(r.refreshed),
    website: r.website === null ? null : String(r.website),
    categories: Array.isArray((r.categories as { items?: unknown[] } | null)?.items) ? ((r.categories as { items: unknown[] }).items.map(String)) : [],
  }));
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cachePath, JSON.stringify({ box, rows }));
}

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
for (const id of DESTINATION_IDS) {
  const dest = DESTINATIONS[id];
  const dir = dest.dataDir;
  const [w, s, e, n] = dest.searchBox;
  const inBox = rows.filter((r) => r.lng > w && r.lng < e && r.lat > s && r.lat < n);
  if (!inBox.length) throw new Error(`${dest.name}: nenhum lugar do Foursquare na área; confira o searchBox (nada foi gravado para esta cidade)`);
  const osm = ["restaurant", "bar", "lodging", "attraction"].flatMap((kind) => {
    const file = join(dir, CANDIDATES_DIR, `${kind}.json`);
    return existsSync(file) ? (readJson(file) as { id: string; name: string; geo: { lat: number; lng: number } }[]) : [];
  });
  const overture = existsSync(join(dir, OVERTURE_FILE)) ? OvertureFile.parse(readJson(join(dir, OVERTURE_FILE))).places : [];
  const file = FoursquareFile.parse(buildFoursquareFile(release, inBox, osm, overture));
  writeFileSync(join(dir, FOURSQUARE_FILE), `${JSON.stringify(file, null, 2)}\n`);
  console.log(
    `${dest.name}: ${inBox.length} lugares do Foursquare na área; ${Object.keys(file.overture_confirmed).length} do Overture confirmados, ${file.closed.length} nossos fechados, ${file.nightlife.length} casas noturnas.`,
  );
}

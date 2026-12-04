/**
 * Re-imports only the climate history of a destination (NASA POWER + NOAA OISST), without touching places.
 * Each region keeps the point it had (read from the current climate.json source), else its configured center.
 *
 *   npm run data:climate -- --dest=florianopolis
 *   npm run data:climate -- --all
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { DESTINATION_IDS, DESTINATIONS, isDestinationId } from "../destinations";
import type { ClimateMonth } from "../schemas";
import { fetchClimate } from "./climate";
import { createFetcher } from "./http";

const { values } = parseArgs({ options: { dest: { type: "string" }, all: { type: "boolean", default: false }, refresh: { type: "boolean", default: false } } });

/** The point a region was imported at: lat/lng of its previous air source URL (Open-Meteo or NASA POWER). */
function previousPoint(months: ClimateMonth[], region: string): { lat: number; lng: number } | null {
  const ref = months.find((m) => m.region === region)?.sources[0]?.ref;
  if (!ref) return null;
  const q = new URL(ref).searchParams;
  const lat = Number(q.get("latitude"));
  const lng = Number(q.get("longitude"));
  return Number.isFinite(lat) && Number.isFinite(lng) && q.has("latitude") ? { lat, lng } : null;
}

async function main() {
  const ids = values.all ? [...DESTINATION_IDS] : values.dest && isDestinationId(values.dest) ? [values.dest] : null;
  if (!ids) throw new Error("use --dest=<id> ou --all");
  const fetcher = createFetcher({ cacheDir: ".cache/http", refresh: values.refresh, minIntervalMs: 3000, log: (m) => console.log(m) });
  for (const id of ids) {
    const d = DESTINATIONS[id];
    const file = join(d.dataDir, "climate.json");
    const before: ClimateMonth[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
    const out: ClimateMonth[] = [];
    for (const [region, def] of Object.entries(d.regions) as [string, { center: { lat: number; lng: number } }][]) {
      const at = previousPoint(before, region) ?? def.center;
      console.log(`${id}/${region}: ${at.lat}, ${at.lng}`);
      out.push(...(await fetchClimate(fetcher, { region, at, sea: d.seaPoint, from: d.climate.from, to: d.climate.to })));
    }
    writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
    console.log(`${id}: ${out.length} meses de clima`);
  }
}

main().catch((e) => {
  console.error(`✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});

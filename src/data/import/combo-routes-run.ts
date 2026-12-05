/**
 * npm run data:combo-routes
 *
 * Road distance and free-flow driving time between the lodging bases of the cities a combined trip joins
 * (combo-pairs.ts × archetypes.ts), from the public OSRM server (OpenStreetMap data, ODbL), once per pair.
 * Written to data/br/combo-routes.json; the engine adds traffic (high season, weekends) on top. Asked by the
 * travel critic (05/12/2026): the straight line × road factor underestimated leaving the island.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { DESTINATIONS, type DestinationId } from "../destinations";
import { ARCHETYPES } from "../../prototype/archetypes";
import { COMBO_PAIRS } from "../../prototype/combo-pairs";
import { ComboRoutesFile, COMBO_ROUTES_PATH } from "../schemas";

const OSRM = process.env.OSRM_URL ?? "https://router.project-osrm.org";
type Point = { key: string; lat: number; lng: number };

function basesOf(id: DestinationId): Point[] {
  const runtime = JSON.parse(readFileSync(`src/prototype/runtime/${id}.json`, "utf8")) as { neighborhoods: { id: string; geo: { lat: number; lng: number } }[] };
  const keys = [...new Set(ARCHETYPES[id].map((a) => a.base))];
  return keys.map((base) => {
    if (base.startsWith("region:")) {
      const region = (DESTINATIONS[id].regions as Record<string, { center: { lat: number; lng: number } }>)[base.slice(7)]!;
      return { key: `${id}:${base}`, ...region.center };
    }
    const n = runtime.neighborhoods.find((x) => x.id === base);
    if (!n) throw new Error(`base ${base} sem bairro em ${id}`);
    return { key: `${id}:${base}`, ...n.geo };
  });
}

const routes: Record<string, { km: number; minutes: number }> = {};
for (const pair of COMBO_PAIRS) {
  const [a, b] = pair.cities;
  const from = basesOf(a);
  const to = basesOf(b);
  const all = [...from, ...to];
  const coords = all.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `${OSRM}/table/v1/driving/${coords}?sources=${from.map((_, i) => i).join(";")}&destinations=${to.map((_, i) => i + from.length).join(";")}&annotations=duration,distance`;
  const res = await fetch(url, { headers: { "User-Agent": "roteirosc-data (offline import)" } });
  if (!res.ok) throw new Error(`OSRM ${res.status} para ${a} × ${b}`);
  const body = (await res.json()) as { code: string; durations: (number | null)[][]; distances: (number | null)[][] };
  if (body.code !== "Ok") throw new Error(`OSRM ${body.code} para ${a} × ${b}`);
  from.forEach((f, i) =>
    to.forEach((t, j) => {
      const s = body.durations[i]![j];
      const m = body.distances[i]![j];
      if (s === null || m === null || s === undefined || m === undefined) return;
      const key = [f.key, t.key].sort().join("|");
      routes[key] = { km: Math.round(m / 1000), minutes: Math.round(s / 60) };
    }),
  );
  console.log(`${a} × ${b}: ${from.length * to.length} rotas`);
}

const file = ComboRoutesFile.parse({
  source: { type: "osm", ref: `${OSRM} table/v1/driving (OSRM, dados © colaboradores do OpenStreetMap, ODbL)`, fetched_at: new Date().toISOString().slice(0, 10) },
  routes: Object.fromEntries(Object.entries(routes).sort(([x], [y]) => x.localeCompare(y))),
});
writeFileSync(COMBO_ROUTES_PATH, `${JSON.stringify(file, null, 2)}\n`);
console.log(`${Object.keys(routes).length} rotas em ${COMBO_ROUTES_PATH}`);

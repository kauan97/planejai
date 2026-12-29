/**
 * DeÔnibus tickets per city and destination (Awin partner): `npm run data:deonibus` writes data/br/deonibus.json.
 *
 * 1. Reads their public sitemap (every route page that exists; anything else is a 404, 44 of 44 sampled on 28/12/2026).
 * 2. Plans the tickets (deonibus-plan.ts): direct, one change, up to the big station nearby, or from a neighbor city.
 * 3. Opens each page the plans need, on up to two dates, and keeps only routes with buses on sale.
 *
 * Answers cached in .cache/deonibus-sold.json (resumable; delete it to recheck). Their rate limit answers 202:
 * wait a minute and retry. Any status other than 200/404 stops the run. Rerun each quarter, or when the weekly
 * check (deonibus-check.ts) finds a route that left the air.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { DESTINATIONS } from "../destinations";
import { haversineKm } from "../../prototype/cities";
import { DEONIBUS_FILE, DeonibusFile, OriginsFile } from "../schemas";
import { borrowFromNeighbor, cityBase, indexRoutes, planTrip, type City, type Planner } from "./deonibus-plan";
import { BASE, SITEMAP, get, publishedRoutes } from "./deonibus-site";
import type { BusPlan } from "../../prototype/origins";

const MAX_KM = 700;
/** Bigger cities count from anywhere (Rio, Belo Horizonte, Brasília...). */
const BIG_CITY = 300_000;
const PARALLEL = 4;
const CACHE = ".cache/deonibus-sold.json";

// 1. Routes that exist.
const pairs = await publishedRoutes();

const { origins } = OriginsFile.parse(JSON.parse(readFileSync("data/br/origins.json", "utf8")));
const brazil = origins.filter((o) => o.country === "BR");
const cities = new Map<string, City>(brazil.map((o) => [cityBase(o), o]));
const routes = indexRoutes(pairs, new Set(cities.keys()));

// 2 and 3. Plans, asking the site only about the routes they need.
const cache: Record<string, number> = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
mkdirSync(".cache", { recursive: true });
/** A Friday at least a week ahead, and the Tuesday after it: some lines run only on some days. */
const friday = new Date();
friday.setUTCDate(friday.getUTCDate() + 7 + ((5 - friday.getUTCDay() + 7) % 7));
const DATES = [0, 4].map((d) => new Date(friday.getTime() + d * 86_400_000).toISOString().slice(0, 10).split("-").reverse().join("/"));
async function busesOnSale([from, to]: [string, string]): Promise<number> {
  const key = `${from}/${to}`;
  if (cache[key] !== undefined) return cache[key]!;
  let buses = 0;
  for (const date of DATES) {
    const { status, body } = await get(`${BASE}${key}?departureDate=${encodeURIComponent(date)}`);
    buses = status === 404 ? 0 : (body.replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").match(/Por Pessoa/g)?.length ?? 0);
    if (buses > 0 || status === 404) break;
  }
  cache[key] = buses;
  if (Object.keys(cache).length % 20 === 0) writeFileSync(CACHE, JSON.stringify(cache));
  return buses;
}
const asked = new Map<string, Promise<[string, string] | null>>();
const planner: Planner = {
  cities,
  routes,
  sold: (key) => {
    const known = asked.get(key);
    if (known) return known;
    const answer = (async () => {
      for (const pair of (routes.get(key) ?? []).slice(0, 2)) if ((await busesOnSale(pair)) > 0) return pair;
      return null;
    })();
    asked.set(key, answer);
    return answer;
  },
};

const dests = Object.values(DESTINATIONS).map((d) => ({ id: d.id, base: cityBase({ name: d.name, region: "SC" }), geo: d.hubs.bus.geo }));
const near = brazil.filter((o) => (o.population ?? 0) >= BIG_CITY || Math.min(...dests.map((d) => haversineKm(o.geo, d.geo))) <= MAX_KM);
const plans = new Map<string, Record<string, BusPlan>>();
const queue = near.flatMap((o) => dests.map((d) => ({ o, d })));
const total = queue.length;
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const plan = await planTrip(planner, cityBase(job.o), job.d);
      if (plan) plans.set(job.o.id, { ...plans.get(job.o.id), [job.d.id]: plan });
      if (queue.length % 500 === 0) console.log(`${total - queue.length}/${total} pares, ${Object.keys(cache).length} páginas conferidas`);
    }
  }),
);
writeFileSync(CACHE, JSON.stringify(cache));

const byId = new Map(near.map((o) => [o.id, o]));
const borrowed: [string, string, BusPlan][] = [];
for (const d of dests) {
  const planned = [...plans].flatMap(([id, p]) => (p[d.id] ? [{ city: byId.get(id)!, plan: p[d.id]! }] : []));
  for (const o of near) {
    if (plans.get(o.id)?.[d.id] || cityBase(o) === d.base) continue;
    const plan = borrowFromNeighbor(o, planned, d.geo);
    if (plan) borrowed.push([o.id, d.id, plan]);
  }
}
for (const [id, dest, plan] of borrowed) plans.set(id, { ...plans.get(id), [dest]: plan });

const file = DeonibusFile.parse({
  sources: [{ type: "affiliate", ref: `${SITEMAP} (trechos publicados, com ônibus à venda em ${DATES.join(" ou ")})`, fetched_at: new Date().toISOString().slice(0, 10) }],
  plans: Object.fromEntries([...plans].sort(([a], [b]) => a.localeCompare(b)).map(([id, p]) => [id, Object.fromEntries(Object.entries(p).sort(([a], [b]) => a.localeCompare(b)))])),
});
writeFileSync(DEONIBUS_FILE, `${JSON.stringify(file)}\n`);
for (const d of dests) {
  const all = [...plans.values()].flatMap((p) => p[d.id] ?? []);
  const own = all.filter((p) => !p.start);
  console.log(`${d.id}: ${own.filter((p) => p.legs.length === 1).length} com 1 passagem, ${own.filter((p) => p.legs.length === 2).length} com 2, ${all.length - own.length} pela cidade vizinha, ${near.length - all.length} sem botão`);
}

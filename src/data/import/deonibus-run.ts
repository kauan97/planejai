/**
 * DeÔnibus route slugs (Awin partner, 12/12/2026): `npm run data:deonibus` writes data/br/deonibus.json.
 *
 * Their search URL is /passagens-de-onibus/<from>-para-<to>?departureDate=DD/MM/YYYY, where each city is
 * "<name>-<uf>" or "<name>-<uf>-todos" (all terminals) and only some cities accept each form; the wrong one
 * is a 404. There is no public city list, so this checks once, offline, every Brazilian municipality within
 * MAX_KM (straight line) of a destination: "-todos" first (covers every terminal), then the plain form,
 * against a counterpart known to work. A 404 depends on the slug, never on the route (checked 12/12/2026:
 * "urubici-sc-todos-para-bombinhas-sc" is a 200). Cities with neither form stay out: the bus block keeps
 * ClickBus for them, so we never send anyone to a 404.
 *
 * One request a second (their rate limit answers 202 after ~1,400 quick ones: wait a minute and retry); answers cached in .cache/deonibus.json (resumable). Any status other
 * than 200/404 stops the run instead of being read as "absent". Rerun each quarter.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { DESTINATIONS } from "../destinations";
import { haversineKm } from "../../prototype/cities";
import { normalizeName } from "../../prototype/origins";
import { DEONIBUS_FILE, DeonibusFile, OriginsFile } from "../schemas";

const MAX_KM = 700;
const PAUSE_MS = 1000;
const CACHE = ".cache/deonibus.json";
const BASE = "https://deonibus.com/passagens-de-onibus/";
/** Counterparts that accept a known form (checked by hand on 12/12/2026). */
const PROBE_TO = "florianopolis-sc-todos";
const PROBE_TO_FLN = "blumenau-sc";
const PROBE_FROM = "sao-paulo-sp-todos";

const plain = (name: string, uf: string) => `${normalizeName(name).replace(/ /g, "-")}-${uf.toLowerCase()}`;

const cache: Record<string, number> = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function status(path: string): Promise<number> {
  if (cache[path] !== undefined) return cache[path]!;
  let res: Response | null = null;
  // 202 = their rate limit (a challenge page, seen on 12/12/2026 after ~1,400 requests): wait and retry.
  for (let attempt = 0; attempt < 4; attempt++) {
    await sleep(attempt ? 60_000 : PAUSE_MS);
    res = await fetch(`${BASE}${path}?departureDate=24/12/2026`, { headers: { "User-Agent": "Mozilla/5.0 (compatible; RoteiroSC-data/1.0)" }, redirect: "manual" });
    if (res.status !== 202) break;
  }
  if (!res) throw new Error(path);
  if (res.status !== 200 && res.status !== 404) throw new Error(`${path}: HTTP ${res.status}; parei sem gravar (rode de novo depois)`);
  cache[path] = res.status;
  mkdirSync(".cache", { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache));
  return res.status;
}

/** The first form that answers 200, "-todos" first. */
async function slugOf(base: string, probe: (slug: string) => string): Promise<string | null> {
  for (const slug of [`${base}-todos`, base]) if ((await status(probe(slug))) === 200) return slug;
  return null;
}

const { origins } = OriginsFile.parse(JSON.parse(readFileSync("data/br/origins.json", "utf8")));
const dests = Object.values(DESTINATIONS);

const destinations: Record<string, string> = {};
for (const d of dests) {
  const slug = await slugOf(plain(d.name, "SC"), (s) => `${PROBE_FROM}-para-${s}`);
  if (!slug) throw new Error(`${d.id}: nenhuma forma do endereço funciona na DeÔnibus`);
  destinations[d.id] = slug;
}

const near = origins
  .filter((o) => o.country === "BR" && Math.min(...dests.map((d) => haversineKm(o.geo, d.hubs.bus.geo))) <= MAX_KM)
  .sort((a, b) => (b.population ?? 0) - (a.population ?? 0));
const found: Record<string, string> = {};
let i = 0;
for (const o of near) {
  const base = plain(o.name, o.region);
  const to = base === "florianopolis-sc" ? PROBE_TO_FLN : PROBE_TO;
  const slug = await slugOf(base, (s) => `${s}-para-${to}`);
  if (slug) found[o.id] = slug;
  if (++i % 100 === 0) console.log(`${i}/${near.length} conferidas, ${Object.keys(found).length} na DeÔnibus`);
}

const today = new Date().toISOString().slice(0, 10);
const file = DeonibusFile.parse({
  sources: [{ type: "affiliate", ref: `${BASE} (endereço conferido por HTTP, ${near.length} municípios a até ${MAX_KM} km)`, fetched_at: today }],
  destinations,
  origins: Object.fromEntries(Object.entries(found).sort(([a], [b]) => a.localeCompare(b))),
});
writeFileSync(DEONIBUS_FILE, `${JSON.stringify(file, null, 2)}\n`);
console.log(`${Object.keys(found).length} de ${near.length} municípios na DeÔnibus; destinos: ${JSON.stringify(destinations)}`);

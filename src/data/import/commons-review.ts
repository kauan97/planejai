/**
 * Wider Wikimedia Commons search for the places of the guides that still have no photo, so agents can
 * pick by eye (the automatic pick only keeps one file, and most are never shown unreviewed).
 *
 *   npx tsx src/data/import/commons-review.ts --dest=<id>
 *     reads .cache/photo-review/<id>/places.json, and for each place without a photo in the runtime:
 *     geotagged files nearby (wider radius than data:photos) + a search by name and town; up to 8
 *     candidates with a 500 px thumbnail in .cache/photo-review/<id>/commons-cand/, listed in
 *     commons-candidates.json;
 *   (agents) commons-picks.json: { "<place id>": "<Commons file name>" };
 *   npx tsx src/data/import/commons-review.ts --dest=<id> --apply
 *     merges the picks into data/<dir>/photo-overrides.json (a person-reviewed pick), then run
 *     `npm run data:photos -- --dest=<id>` and `npm run data:runtime`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DESTINATIONS, type DestinationId } from "../destinations";
import { parsePhotoPages, scorePhoto } from "./photos";
import { COMMONS_API_URL } from "./wikidata";

const UA = { "User-Agent": "RoteiroSC/1.0 (+https://roteirosc.com.br)" };
const LOOSE = process.argv.includes("--loose");
const MAX = LOOSE ? 10 : 8;
const SUFFIX = LOOSE ? "-loose" : "";
type ReviewPlace = { id: string; name: string; kind: string; region: string; commons_photo: boolean };
type RuntimePlaces = { places: Record<string, { id: string; geo: { lat: number; lng: number } }[]>; photos: Record<string, unknown> };

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const readJson = <T>(path: string, fallback: T): T => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : fallback);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function api<T>(params: Record<string, string>): Promise<T> {
  const res = await fetch(`${COMMONS_API_URL}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`, { headers: UA });
  if (!res.ok) throw new Error(`Commons ${res.status}`);
  await sleep(150);
  return (await res.json()) as T;
}

async function collect(dest: DestinationId) {
  const dir = join(".cache", "photo-review", dest);
  const places = readJson<ReviewPlace[]>(join(dir, "places.json"), []);
  const runtime = readJson<RuntimePlaces>(join("src", "prototype", "runtime", `${dest}.json`), { places: {}, photos: {} });
  const geo = new Map(Object.values(runtime.places).flat().map((p) => [p.id, p.geo]));
  const town = DESTINATIONS[dest].shortName;
  mkdirSync(join(dir, "commons-cand"), { recursive: true });
  const out: Record<string, unknown[]> = {};
  const todo = places.filter((p) => !runtime.photos[p.id] && p.kind !== "restaurant" && p.kind !== "bar");
  // In --loose mode, skip files already shown to the agents in the first pass.
  const first = readJson<Record<string, { file: string }[]>>(join(dir, "commons-candidates.json"), {});
  const seen = new Set(Object.values(first).flat().map((c) => c.file));
  for (const [i, place] of todo.entries()) {
    const g = geo.get(place.id);
    const files = new Set<string>();
    if (g) {
      const radius = place.kind === "beach" ? 1500 : place.kind === "trail" ? 2000 : 800;
      const near = await api<{ query?: { geosearch?: { title: string }[] } }>({ action: "query", list: "geosearch", gsnamespace: "6", gscoord: `${g.lat}|${g.lng}`, gsradius: String(radius), gslimit: "50" });
      for (const r of near.query?.geosearch ?? []) files.add(r.title.replace(/^File:/, ""));
    }
    const found = await api<{ query?: { search?: { title: string }[] } }>({ action: "query", list: "search", srnamespace: "6", srsearch: `${place.name} ${town}`, srlimit: "20" });
    for (const r of found.query?.search ?? []) files.add(r.title.replace(/^File:/, ""));
    const list = [...files];
    const photos = [];
    for (let k = 0; k < list.length; k += 50) {
      const res = await api<Parameters<typeof parsePhotoPages>[0]>({
        action: "query",
        prop: "imageinfo|categories",
        iiprop: "url|size|mime|extmetadata",
        iiurlwidth: "500",
        iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl|ObjectName|ImageDescription",
        clcategories: "Category:Featured pictures on Wikimedia Commons|Category:Quality images|Category:Valued images",
        cllimit: "max",
        titles: list.slice(k, k + 50).map((f) => `File:${f}`).join("|"),
      });
      for (const [, photo] of parsePhotoPages(res)) {
        // --loose: files near the place that do not name it (an agent looks at each one); still no maps, logos or small files.
        const score = scorePhoto({ name: place.name }, photo, LOOSE) ?? null;
        if (score === null || photo.originalWidth < 1200) continue;
        if (LOOSE && seen.has(photo.file)) continue;
        photos.push({ ...photo, score });
      }
    }
    photos.sort((a, b) => b.score - a.score || (a.file < b.file ? -1 : 1));
    const top = photos.slice(0, MAX);
    const saved = [];
    for (const [n, p] of top.entries()) {
      const thumb = join(dir, "commons-cand", `${place.id}${SUFFIX}__${n + 1}.jpg`);
      if (!existsSync(thumb)) {
        const img = await fetch(p.url, { headers: UA });
        if (!img.ok) continue;
        writeFileSync(thumb, Buffer.from(await img.arrayBuffer()));
        await sleep(150);
      }
      saved.push({ n: n + 1, file: p.file, thumb, author: p.author, license: p.license, description: p.description.slice(0, 200), width: p.originalWidth, height: p.originalHeight, quality: p.quality, score: p.score });
    }
    out[place.id] = saved;
    console.log(`${i + 1}/${todo.length} ${place.id}: ${files.size} arquivos, ${saved.length} candidatas`);
  }
  writeFileSync(join(dir, `commons-candidates${SUFFIX}.json`), `${JSON.stringify(out, null, 1)}\n`);
}

function apply(dest: DestinationId) {
  const dir = join(".cache", "photo-review", dest);
  const picks = readJson<Record<string, string>>(join(dir, "commons-picks.json"), {});
  const path = join(DESTINATIONS[dest].dataDir, "photo-overrides.json");
  const overrides = readJson<Record<string, string | null>>(path, {});
  for (const [id, file] of Object.entries(picks)) overrides[id] = file;
  writeFileSync(path, `${JSON.stringify(Object.fromEntries(Object.entries(overrides).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2)}\n`);
  console.log(`${path}: ${Object.keys(picks).length} escolhas aplicadas. Agora: npm run data:photos -- --dest=${dest} && npm run data:runtime`);
}

const dest = arg("dest") as DestinationId | undefined;
if (!dest || !DESTINATIONS[dest]) throw new Error("--dest=<destino> obrigatório");
if (process.argv.includes("--apply")) apply(dest);
else
  collect(dest).catch((e) => {
    console.error(e);
    process.exit(1);
  });

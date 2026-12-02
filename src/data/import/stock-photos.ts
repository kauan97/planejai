/**
 * Stock photos from Unsplash for the places of the guides (decided 01/12/2026: beautiful photos of the
 * tourist spots; no photo beats a wrong or weak one). Three steps, the middle one done by agents:
 *
 *   npm run data:photos:stock -- search --dest=<id> --query="Lagoa da Conceição" [--page=2]
 *     one API call: results appended to .cache/photo-review/<id>/candidates.json, and a small
 *     thumbnail per photo in .cache/photo-review/<id>/thumbs/ so an agent can look at it;
 *   (agents) .cache/photo-review/<id>/choices.json: { "<place id>": "<unsplash photo id>" | null };
 *   npm run data:photos:stock -- apply --dest=<id>
 *     writes data/<dir>/photos-stock.json from the choices (null removes a place) and registers each new
 *     use with Unsplash's download endpoint, as its API guidelines ask.
 *
 * Unsplash API rules followed here: photos are hotlinked from images.unsplash.com (never re-hosted),
 * each shows "Foto de <autor> no Unsplash" with links carrying utm_source/utm_medium, and the key stays
 * in .env.local (demo mode: 50 requests per hour, shown after each call).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { DESTINATIONS, type DestinationId } from "../destinations";
import { StockPhotos } from "../schemas";

const API = "https://api.unsplash.com";
export const UTM = "utm_source=roteiro_sc&utm_medium=referral";


type UnsplashPhoto = {
  id: string;
  width: number;
  height: number;
  alt_description: string | null;
  description: string | null;
  urls: { raw: string; small: string };
  links: { html: string; download_location: string };
  user: { name: string; links: { html: string } };
};
type Candidate = { id: string; width: number; height: number; alt: string; description: string; raw: string; page: string; download: string; author: string; author_url: string; queries: string[] };

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const readJson = <T>(path: string, fallback: T): T => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : fallback);
const writeJson = (path: string, value: unknown) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);

function key(): string {
  const k = process.env.UNSPLASH_ACCESS_KEY;
  if (!k) throw new Error("UNSPLASH_ACCESS_KEY ausente: coloque no .env.local");
  return k;
}

async function api(path: string): Promise<{ body: unknown; remaining: string | null }> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Client-ID ${key()}`, "Accept-Version": "v1" } });
  if (!res.ok) throw new Error(`Unsplash ${res.status}: ${await res.text()}`);
  return { body: await res.json(), remaining: res.headers.get("x-ratelimit-remaining") };
}

async function search(dest: DestinationId, query: string, page: number) {
  const dir = join(".cache", "photo-review", dest);
  mkdirSync(join(dir, "thumbs"), { recursive: true });
  const { body, remaining } = await api(`/search/photos?${new URLSearchParams({ query, page: String(page), per_page: "20", orientation: "landscape", content_filter: "high" })}`);
  const results = (body as { results: UnsplashPhoto[] }).results;
  const path = join(dir, "candidates.json");
  const all = readJson<Record<string, Candidate>>(path, {});
  let added = 0;
  for (const p of results) {
    const c = all[p.id];
    if (c) {
      if (!c.queries.includes(query)) c.queries.push(query);
      continue;
    }
    all[p.id] = { id: p.id, width: p.width, height: p.height, alt: p.alt_description ?? "", description: p.description ?? "", raw: p.urls.raw, page: p.links.html, download: p.links.download_location, author: p.user.name, author_url: p.user.links.html, queries: [query] };
    added++;
    const thumb = join(dir, "thumbs", `${p.id}.jpg`);
    if (!existsSync(thumb)) {
      const img = await fetch(`${p.urls.raw}&w=480&q=70&fm=jpg&fit=max`);
      if (img.ok) writeFileSync(thumb, Buffer.from(await img.arrayBuffer()));
    }
  }
  writeJson(path, all);
  console.log(`"${query}" p${page}: ${results.length} resultados, ${added} novos · ${Object.keys(all).length} candidatos · restam ${remaining ?? "?"} buscas nesta hora`);
}

async function apply(dest: DestinationId) {
  const dir = join(".cache", "photo-review", dest);
  const candidates = readJson<Record<string, Candidate>>(join(dir, "candidates.json"), {});
  const choices = z.record(z.string(), z.string().nullable()).parse(readJson(join(dir, "choices.json"), {}));
  const outPath = join(DESTINATIONS[dest].dataDir, "photos-stock.json");
  const current = StockPhotos.parse(readJson(outPath, {}));
  const today = new Date().toISOString().slice(0, 10);
  let registered = 0;
  for (const [placeId, photoId] of Object.entries(choices)) {
    if (photoId === null) {
      delete current[placeId];
      continue;
    }
    if (current[placeId]?.photo_id === photoId) continue;
    const c = candidates[photoId];
    if (!c) throw new Error(`${placeId}: foto ${photoId} não está nos candidatos`);
    current[placeId] = {
      source: "unsplash",
      photo_id: c.id,
      url: c.raw,
      width: c.width,
      height: c.height,
      author: c.author,
      author_url: `${c.author_url}?${UTM}`,
      page_url: `${c.page}?${UTM}`,
      alt: c.alt,
      chosen_at: today,
    };
    await api(new URL(c.download).pathname + new URL(c.download).search); // "download" event: required when a photo is used
    registered++;
  }
  // Commons photos judged weak ("drop"): hidden for good (photo-overrides null) and out of photos.json now.
  const verdicts = z.record(z.string(), z.enum(["keep", "drop"])).parse(readJson(join(dir, "commons-verdicts.json"), {}));
  // A place that later got a better Commons pick (commons-picks.json) keeps it: the drop was about the old photo.
  const repicked = readJson<Record<string, string>>(join(dir, "commons-picks.json"), {});
  const dropped = Object.entries(verdicts).filter(([id, v]) => v === "drop" && !repicked[id]).map(([id]) => id);
  if (dropped.length) {
    const overridesPath = join(DESTINATIONS[dest].dataDir, "photo-overrides.json");
    const overrides = readJson<Record<string, string | null>>(overridesPath, {});
    const photosPath = join(DESTINATIONS[dest].dataDir, "photos.json");
    const photos = readJson<Record<string, unknown>>(photosPath, {});
    for (const id of dropped) {
      overrides[id] = null;
      delete photos[id];
    }
    writeJson(overridesPath, Object.fromEntries(Object.entries(overrides).sort(([a], [b]) => (a < b ? -1 : 1))));
    writeJson(photosPath, photos);
    console.log(`Commons: ${dropped.length} foto(s) retirada(s): ${dropped.join(", ")}`);
  }
  const sorted = Object.fromEntries(Object.entries(current).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeJson(outPath, StockPhotos.parse(sorted));
  console.log(`${outPath}: ${Object.keys(sorted).length} fotos (${registered} novas registradas no Unsplash)`);
}

async function main() {
  const [command] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const dest = arg("dest") as DestinationId | undefined;
  if (!dest || !DESTINATIONS[dest]) throw new Error("--dest=<destino> obrigatório");
  if (command === "search") {
    const query = arg("query");
    if (!query) throw new Error('--query="..." obrigatório');
    await search(dest, query, Number(arg("page") ?? 1));
  } else if (command === "apply") await apply(dest);
  else throw new Error("comando: search | apply");
}

if (process.argv[1]?.endsWith("stock-photos.ts")) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}

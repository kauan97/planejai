/**
 * Copies the reviewed Wikimedia Commons photos to public/fotos as WebP (02/12/2026), so pages serve
 * them from our own domain: no third-party cookies (Lighthouse "Best practices"), no extra connection
 * before the first photo, and a long immutable cache. Unsplash photos stay hotlinked (its API rules).
 *
 *   npm run data:photos:local            # every destination; then npm run data:runtime
 *
 * For each Commons photo the runtime shows, it downloads the 500/960/1280 px Commons thumbnails (never
 * above the original width), re-encodes them as WebP and writes public/fotos/<dir>/<id>-<hash>-<w>.webp.
 * Files no photo uses any more are removed. Credits do not change: author, license and the Commons page.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";
import { DESTINATIONS, DESTINATION_IDS } from "../destinations";
import { buildRuntime, LOCAL_PHOTO_DIR, localPhotoBase, localWidths } from "../../prototype/runtime";

const UA = { "User-Agent": "RoteiroSC/1.0 (+https://roteirosc.com.br)" };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function download(url: string): Promise<Buffer> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { headers: UA });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    await sleep(1500 * (attempt + 1));
  }
  throw new Error(`Commons recusou ${url}`);
}

async function main() {
  let written = 0;
  let removed = 0;
  for (const id of DESTINATION_IDS) {
    const destination = DESTINATIONS[id];
    const dir = join("public", LOCAL_PHOTO_DIR, basename(destination.dataDir));
    mkdirSync(dir, { recursive: true });
    const keep = new Set<string>();
    const { photos } = buildRuntime(destination);
    for (const [placeId, photo] of Object.entries(photos)) {
      if (photo.source === "unsplash") continue;
      const base = localPhotoBase(destination.dataDir, placeId, photo.url);
      for (const w of localWidths(photo.width)) {
        const file = `${basename(base)}-${w}.webp`;
        keep.add(file);
        const path = join(dir, file);
        if (existsSync(path)) continue;
        const source = await download(photo.url.replace(/\/\d+px-/, `/${w}px-`));
        writeFileSync(path, await sharp(source).webp({ quality: 72, effort: 6 }).toBuffer());
        written++;
        await sleep(150);
      }
    }
    for (const file of readdirSync(dir)) {
      if (!keep.has(file)) {
        rmSync(join(dir, file));
        removed++;
      }
    }
    console.log(`${destination.name}: ${keep.size} arquivos em ${dir}`);
  }
  console.log(`${written} novos, ${removed} removidos. Agora: npm run data:runtime`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

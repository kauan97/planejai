/**
 * Copies the reviewed Wikimedia Commons photos to public/fotos as WebP (02/12/2026), so pages serve
 * them from our own domain: no third-party cookies (Lighthouse "Best practices"), no extra connection
 * before the first photo, and a long immutable cache. Unsplash photos stay hotlinked (its API rules).
 *
 *   npm run data:photos:local            # every destination; then npm run data:runtime
 *
 * For each Commons photo the runtime shows, it writes the LOCAL_PHOTO_WIDTHS, never above the original
 * width (Commons thumbnails at 500/960/1280, the others resized from the next one), re-encodes them as WebP and writes public/fotos/<dir>/<id>-<hash>-<w>.webp.
 * Files no photo uses any more are removed. Credits do not change: author, license and the Commons page.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import sharp from "sharp";
import { DESTINATIONS, DESTINATION_IDS } from "../destinations";
import { buildRuntime, LOCAL_PHOTO_DIR, localPhotoBase, localWidths } from "../../prototype/runtime";

const COMMONS_SERVED = [500, 960, 1280] as const;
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
        // Commons serves only 500/960/1280: other widths are resized from the next one it serves.
        // A Commons thumbnail is never larger than the original: then the original file itself.
        const fetchWidth = COMMONS_SERVED.find((c) => c >= w) ?? 1280;
        const url = fetchWidth <= photo.width ? photo.url.replace(/\/\d+px-/, `/${fetchWidth}px-`) : photo.url.replace(/\/thumb(\/.+?)\/[^/]+$/, "$1");
        const source = await download(url);
        const image = fetchWidth === w ? sharp(source) : sharp(source).resize({ width: w });
        writeFileSync(path, await image.webp({ quality: 72, effort: 6 }).toBuffer());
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

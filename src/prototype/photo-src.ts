/**
 * Sized photo URLs for <img src/srcset>, by source:
 * - Unsplash (hotlinked, as its API asks): the CDN resizes with &w=, any width;
 * - Wikimedia Commons: only standard thumbnail widths are served (500, 960, 1280; 640 is refused);
 * - local copies of Commons photos (`local`, npm run data:photos:local): 500/640/760/960/1280, as WebP
 *   from our domain, never above the original width.
 */
type SizedPhoto = { url: string; width: number; source?: "unsplash"; local?: string };

const COMMONS_WIDTHS = [500, 960, 1280] as const;
/** Same as LOCAL_PHOTO_WIDTHS/localWidths in runtime.ts (kept here: this file is bundled for the browser, runtime.ts is not). */
const LOCAL_WIDTHS = [500, 640, 760, 960, 1280] as const;
const localWidthsOf = (originalWidth: number) => LOCAL_WIDTHS.filter((w, i) => i === 0 || w <= originalWidth);
/** 720 and 1080: phones at 2x and 3x, whose photo is the screen minus 32 px; without them they took 800 and 1200. */
const UNSPLASH_WIDTHS = [480, 640, 720, 800, 1080, 1200, 1600] as const;

/** An absolute URL (structured data needs one; our own photos are served from /fotos). */
export const absoluteUrl = (src: string, origin: string) => (src.startsWith("/") ? `${origin}${src}` : src);

export function photoSrc(p: SizedPhoto, width: number): string {
  if (p.source === "unsplash") return `${p.url}&w=${width}&q=75&auto=format&fit=max`;
  if (p.local) {
    const widths = localWidthsOf(p.width);
    return `${p.local}-${widths.find((c) => c >= width) ?? widths[widths.length - 1]}.webp`;
  }
  const w = COMMONS_WIDTHS.find((c) => c >= width) ?? 1280;
  return p.url.replace(/\/\d+px-/, `/${w}px-`);
}

export function photoSrcSet(p: SizedPhoto): string {
  if (p.source === "unsplash") return UNSPLASH_WIDTHS.map((w) => `${photoSrc(p, w)} ${w}w`).join(", ");
  if (p.local) return localWidthsOf(p.width).map((w) => `${p.local}-${w}.webp ${w}w`).join(", ");
  return COMMONS_WIDTHS.filter((w) => w <= Math.max(p.width, 500)).map((w) => `${p.url.replace(/\/\d+px-/, `/${w}px-`)} ${w}w`).join(", ");
}

/**
 * A small thumbnail (guide rows, 72 px on screen): Unsplash resizes to any width, so ask for 1x/2x/3x of
 * the box instead of the 480 px floor of the full srcset (seo-critic 06/12/2026); other sources keep theirs.
 */
export function photoThumb(p: SizedPhoto, px: number): { src: string; srcSet: string } {
  if (p.source !== "unsplash") return { src: photoSrc(p, 500), srcSet: photoSrcSet(p) };
  return { src: photoSrc(p, px * 2), srcSet: [1, 2, 3].map((x) => `${photoSrc(p, px * x)} ${px * x}w`).join(", ") };
}

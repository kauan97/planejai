/**
 * Sized photo URLs for <img src/srcset>, by source:
 * - Unsplash (hotlinked, as its API asks): the CDN resizes with &w=, any width;
 * - Wikimedia Commons: only standard thumbnail widths are served (500, 960, 1280; 640 is refused);
 * - local copies of Commons photos (`local`, npm run data:photos:local): the same widths, as WebP from
 *   our domain, never above the original width.
 */
type SizedPhoto = { url: string; width: number; source?: "unsplash"; local?: string };

const COMMONS_WIDTHS = [500, 960, 1280] as const;
/** Same rule as localWidths in runtime.ts (kept here: this file is bundled for the browser, runtime.ts is not). */
const localWidthsOf = (originalWidth: number) => COMMONS_WIDTHS.filter((w, i) => i === 0 || w <= originalWidth);
const UNSPLASH_WIDTHS = [480, 800, 1200, 1600] as const;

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

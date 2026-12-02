/**
 * Sized photo URLs for <img src/srcset>, by source:
 * - Unsplash (hotlinked, as its API asks): the CDN resizes with &w=, any width;
 * - Wikimedia Commons: only standard thumbnail widths are served (500, 960, 1280; 640 is refused).
 */
type SizedPhoto = { url: string; width: number; source?: "unsplash" };

const COMMONS_WIDTHS = [500, 960, 1280] as const;
const UNSPLASH_WIDTHS = [480, 800, 1200, 1600] as const;

export function photoSrc(p: SizedPhoto, width: number): string {
  if (p.source === "unsplash") return `${p.url}&w=${width}&q=75&auto=format&fit=max`;
  const w = COMMONS_WIDTHS.find((c) => c >= width) ?? 1280;
  return p.url.replace(/\/\d+px-/, `/${w}px-`);
}

export function photoSrcSet(p: SizedPhoto): string {
  if (p.source === "unsplash") return UNSPLASH_WIDTHS.map((w) => `${photoSrc(p, w)} ${w}w`).join(", ");
  return COMMONS_WIDTHS.filter((w) => w <= Math.max(p.width, 500)).map((w) => `${p.url.replace(/\/\d+px-/, `/${w}px-`)} ${w}w`).join(", ");
}

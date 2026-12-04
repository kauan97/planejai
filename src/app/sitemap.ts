import type { MetadataRoute } from "next";
import { CONTENT_PAGES, contentPath, GUIDES_PATH, hubCities, hubPath, PLACE_PAGES, placePagePath } from "@/content/pages";
import { LANG_PAIRS, REVIEWED, SITE } from "./site";

/**
 * Only real, indexable pages: home (pt and es), the guides index, hubs, guides, place pages and the fixed
 * pages, each with the date its text was last reviewed (never the build time). Pages in both languages carry
 * their hreflang alternates. Empty while SITE.indexable is off.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE.indexable) return [];
  return [
    { url: `${SITE.url}/`, lastModified: REVIEWED.home, changeFrequency: "weekly", priority: 1, alternates: alt("home") },
    { url: `${SITE.url}/es`, lastModified: REVIEWED.home, changeFrequency: "weekly", priority: 0.8, alternates: alt("home") },
    { url: `${SITE.url}/planejar`, lastModified: REVIEWED.planejar, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE.url}${GUIDES_PATH}`, lastModified: CONTENT_PAGES.map((p) => p.revisadoEm).sort().at(-1)!, changeFrequency: "weekly", priority: 0.9 },
    ...hubCities().map((h) => ({ url: `${SITE.url}${hubPath(h.destino)}`, lastModified: h.pages.map((p) => p.revisadoEm).sort().at(-1)!, changeFrequency: "weekly" as const, priority: 0.9 })),
    ...CONTENT_PAGES.map((p) => ({ url: `${SITE.url}${contentPath(p)}`, lastModified: p.revisadoEm, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...PLACE_PAGES.map((p) => ({ url: `${SITE.url}${placePagePath(p)}`, lastModified: p.revisadoEm, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE.url}/sobre`, lastModified: REVIEWED.sobre, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE.url}/privacidade`, lastModified: REVIEWED.privacidade, changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE.url}/termos`, lastModified: REVIEWED.termos, changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE.url}/creditos`, lastModified: REVIEWED.creditos, changeFrequency: "yearly", priority: 0.2, alternates: alt("creditos") },
    { url: `${SITE.url}/es/creditos`, lastModified: REVIEWED.creditos, changeFrequency: "yearly", priority: 0.1, alternates: alt("creditos") },
  ];
}

/** hreflang alternates of a sitemap entry, with absolute URLs. */
function alt(pair: keyof typeof LANG_PAIRS) {
  const { pt, es } = LANG_PAIRS[pair];
  return { languages: { "pt-BR": `${SITE.url}${pt}`, es: `${SITE.url}${es}`, "x-default": `${SITE.url}${pt}` } };
}

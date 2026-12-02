import type { MetadataRoute } from "next";
import { CONTENT_PAGES, contentPath, GUIDES_PATH, hubCities, hubPath, PLACE_PAGES, placePagePath } from "@/content/pages";
import { SITE } from "./site";

/**
 * Only real, indexable pages: home, the guides index, credits and the published content pages, each with the date its text
 * was last reviewed (never the build time). Empty until launch (SITE.indexable), so the test deploy never
 * advertises pages.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE.indexable) return [];
  return [
    { url: `${SITE.url}/`, lastModified: "2026-12-01", changeFrequency: "weekly", priority: 1 },
    { url: `${SITE.url}${GUIDES_PATH}`, lastModified: CONTENT_PAGES.map((p) => p.revisadoEm).sort().at(-1)!, changeFrequency: "weekly", priority: 0.9 },
    ...hubCities().map((h) => ({ url: `${SITE.url}${hubPath(h.destino)}`, lastModified: h.pages.map((p) => p.revisadoEm).sort().at(-1)!, changeFrequency: "weekly" as const, priority: 0.9 })),
    ...CONTENT_PAGES.map((p) => ({ url: `${SITE.url}${contentPath(p)}`, lastModified: p.revisadoEm, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...PLACE_PAGES.map((p) => ({ url: `${SITE.url}${placePagePath(p)}`, lastModified: p.revisadoEm, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE.url}/sobre`, lastModified: "2026-12-01", changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE.url}/privacidade`, lastModified: "2026-12-01", changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE.url}/termos`, lastModified: "2026-12-01", changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE.url}/creditos`, lastModified: "2026-12-01", changeFrequency: "yearly", priority: 0.2 },
  ];
}

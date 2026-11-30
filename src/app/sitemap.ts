import type { MetadataRoute } from "next";

/**
 * Only real, indexable pages. The public destination pages (/destinos/<cidade>/...) will be added
 * from destinations.ts with the date of their data as lastModified, never the build time.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://planejai.com.br/", lastModified: "2026-11-09", changeFrequency: "weekly", priority: 1 }];
}

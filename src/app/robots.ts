import type { MetadataRoute } from "next";
import { SITE } from "./site";

/**
 * Nothing is blocked here: a blocked page never shows Google its noindex. Tool screens carry
 * `noindex, follow` and, until launch, every page is noindex (SITE.indexable in site.ts).
 * Query strings are not blocked: campaign links (utm_*) must still reach the canonical pages.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/" }], sitemap: `${SITE.url}/sitemap.xml` };
}

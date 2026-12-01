import type { MetadataRoute } from "next";

/**
 * /prototipo and /es/prototipo are noindex and must not ship to production; the Disallow is only a safety belt.
 * Query strings are not blocked: campaign links (utm_*) must still reach the canonical pages.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/prototipo", "/es/prototipo"] }],
    sitemap: "https://planejai.com.br/sitemap.xml",
  };
}

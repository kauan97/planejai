import type { MetadataRoute } from "next";
import { SITE } from "./site";

/**
 * Tool screens are blocked (17/12/2026). They carry `noindex, follow` and their state lives in the query
 * string, so every chip is a new URL: from 16/12 Googlebot was permuting them (~25k requests/day, all
 * SSR, over the free plan's 10 ms CPU) and spending crawl budget away from the guides. None of them is
 * in the index. Bare `/planejar` stays open (it is the CTA of every public page); public pages and
 * campaign links (utm_*) are untouched. `/api` stays open: blocking it could hide resources Google needs
 * to render public pages.
 */
export const TOOL_DISALLOW: readonly string[] = ["/planejar/", "/planejar?", "/roteiro", "/viagens", "/avaliar", "/r/", "/r?"].flatMap(
  (p) => [p, `/es${p}`],
);

/** Admin panel (17/12/2026): behind a login, noindex by header too; never linked from the site. */
export const ADMIN_DISALLOW: readonly string[] = ["/admin"];

/** Affiliate short links (28/12/2026): redirects to the ticket seller, nothing to crawl. `/ig` stays open (its noindex must be read). */
export const TICKET_DISALLOW: readonly string[] = ["/i/"];

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: [...TOOL_DISALLOW, ...ADMIN_DISALLOW, ...TICKET_DISALLOW] }], sitemap: `${SITE.url}/sitemap.xml` };
}

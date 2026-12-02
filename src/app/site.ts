import type { Metadata } from "next";

/**
 * Site-wide switches. `indexable` stays false until roteirosc.com.br points to the Worker and the app is
 * launched: until then the test deploy (workers.dev) must never be indexed. Tool screens (form, quiz,
 * itinerary with its state in the URL, saved trips) are always noindex; content pages follow `indexable`.
 */
export const SITE = { url: "https://roteirosc.com.br", indexable: false, email: "contato@roteirosc.com.br" } as const;

/**
 * Share image of the pages that set their own openGraph (a page's openGraph replaces the layout's, image
 * included): the same 1200×630 card as src/app/(pt)/opengraph-image.png.
 */
export const OG_IMAGE = [{ url: "/og.png", width: 1200, height: 630, alt: "Roteiro SC: diz quem vai e quanto quer gastar, a gente monta o roteiro" }];

/** The publisher of every page (JSON-LD), defined once and referenced by @id. */
export const ORGANIZATION = {
  "@type": "Organization",
  "@id": `${SITE.url}/#organizacao`,
  name: "Roteiro SC",
  url: `${SITE.url}/`,
  logo: `${SITE.url}/icon.svg`,
  email: SITE.email,
} as const;

/** The person who reviews and signs the guides (their byline links to /sobre#quem-faz). */
export const PERSON = {
  "@type": "Person",
  "@id": `${SITE.url}/sobre#quem-faz`,
  name: "Kauan Barros",
  description: "morador de Florianópolis",
  url: `${SITE.url}/sobre#quem-faz`,
} as const;

/** Robots for a public page (home, credits, content): indexable only after launch. */
export const publicRobots: Metadata["robots"] = SITE.indexable ? { index: true, follow: true } : { index: false, follow: false };

/** Robots for a tool screen: never indexed, but its links are followed. */
export const toolRobots: Metadata["robots"] = { index: false, follow: true };

import type { Metadata } from "next";

/**
 * Site-wide switches. `indexable` turned on for the launch (03/12/2026): public pages are indexed and listed
 * in the sitemap. Tool screens (form, quiz, itinerary with its state in the URL, saved trips) are always
 * noindex; content pages follow `indexable`.
 */
export const SITE = { url: "https://roteirosc.com.br", indexable: true, email: "contato@roteirosc.com.br" } as const;

/**
 * Pages that exist in both languages (hreflang). Guides are Portuguese only and never get alternates:
 * an hreflang must point to a real translation of the same page.
 */
export const LANG_PAIRS = { home: { pt: "/", es: "/es" } } as const;

/** hreflang alternates of a page in both languages (x-default is the Portuguese one). */
export const langAlternates = (pair: keyof typeof LANG_PAIRS) => ({ "pt-BR": LANG_PAIRS[pair].pt, es: LANG_PAIRS[pair].es, "x-default": LANG_PAIRS[pair].pt });

/**
 * When the text of each fixed page last changed (sitemap lastModified). Update it with the text: it is the
 * date Google sees, never the build time.
 */
export const REVIEWED = { planejar: "2026-12-04", home: "2026-12-02", sobre: "2026-12-12", privacidade: "2026-12-31", termos: "2026-12-12", creditos: "2026-12-01" } as const;

/**
 * Share image of the pages that set their own openGraph (a page's openGraph replaces the layout's, image
 * included): the same 1200×630 card as src/app/(pt)/opengraph-image.png.
 */
export const OG_IMAGE = [{ url: "/og.png?v=2", width: 1200, height: 630, alt: "Roteiro SC: diz quem vai e quanto quer gastar, a gente monta o roteiro" }];

/** Official profiles: JSON-LD `sameAs` and the footer icons (SocialLinks). */
export const SOCIAL = [
  { name: "Instagram", url: "https://www.instagram.com/roteiro_sc/" },
  { name: "YouTube", url: "https://www.youtube.com/@roteiro_sc" },
  { name: "TikTok", url: "https://www.tiktok.com/@roteiro_sc" },
  // The page has no username: facebook.com/roteirosc belongs to someone else (checked on 27/12/2026).
  { name: "Facebook", url: "https://www.facebook.com/profile.php?id=61597942734920" },
] as const;

/**
 * The Roteiro SC WhatsApp (WhatsApp Business on its own number, the logo as the profile photo; tech lead,
 * 23/12/2026). Digits only, with the country code (e.g. "5548999990000"). Null: no contact button anywhere.
 */
export const WHATSAPP_NUMBER: string | null = null;

/** The Instagram profile, linked at the end of the guides and in the PDF footer (tech lead, 15/12/2026). */
export const INSTAGRAM = { handle: "@roteiro_sc", url: SOCIAL[0].url } as const;

/** The publisher of every page (JSON-LD), defined once and referenced by @id. */
export const ORGANIZATION = {
  "@type": "Organization",
  "@id": `${SITE.url}/#organizacao`,
  name: "Roteiro SC",
  // How people type the brand ("roteirosc"): helps Google tie the query to the name (05/12/2026).
  alternateName: ["roteirosc", "roteirosc.com.br"],
  url: `${SITE.url}/`,
  logo: `${SITE.url}/marca/logo-512.png`,
  email: SITE.email,
  // Official profiles (tech lead, 05/12/2026): ties the brand to one entity. All four networks since 27/12/2026 (tech lead); one that leaves the 4-week test leaves this list too.
  sameAs: SOCIAL.map((p) => p.url),
  founder: { "@id": `${SITE.url}/sobre#quem-faz` },
} as const;

/** The person who reviews and signs the guides (their byline links to /sobre#quem-faz). */
export const PERSON = {
  "@type": "Person",
  "@id": `${SITE.url}/sobre#quem-faz`,
  name: "Kauan Barros",
  description: "morador de Florianópolis",
  url: `${SITE.url}/sobre#quem-faz`,
  image: `${SITE.url}/sobre/kauan-barros.jpg`,
  jobTitle: "Desenvolvedor de software",
  homeLocation: { "@type": "Place", name: "Florianópolis, SC" },
  worksFor: { "@id": `${SITE.url}/#organizacao` },
  // Personal profiles (tech lead, 12/12/2026): tie the byline to a real, verifiable person (E-E-A-T).
  sameAs: ["https://www.linkedin.com/in/orlando-kauan-barros-da-silva-5aa632111", "https://www.instagram.com/kauan.barros.9/"],
} as const;

/** Robots for a public page (home, credits, content): indexable only after launch. */
export const publicRobots: Metadata["robots"] = SITE.indexable ? { index: true, follow: true } : { index: false, follow: false };

/** Robots for a tool screen: never indexed, but its links are followed. */
export const toolRobots: Metadata["robots"] = { index: false, follow: true };

/**
 * Languages of the site (E1 of the Spanish version, 30/11/2026). Portuguese has no prefix; Spanish
 * lives under /es (same domain, so it shares the authority of planejai.com.br; hreflang links both).
 * Spanish is rioplatense (vos), for Argentina and Uruguay. Never redirect by Accept-Language.
 */
export const LANGS = ["pt", "es"] as const;
export type Lang = (typeof LANGS)[number];

/** Locale for Intl (numbers, dates) and <html lang>. Thousands use "." in both, so R$ 4.150 reads the same. */
export const LOCALE: Record<Lang, string> = { pt: "pt-BR", es: "es-AR" };
export const HTML_LANG: Record<Lang, string> = { pt: "pt-BR", es: "es" };

/** "/prototipo/roteiro" → "/es/prototipo/roteiro" in Spanish. Paths always start with "/". */
export const localePath = (lang: Lang, path: string) => (lang === "pt" ? path : path === "/" ? "/es" : `/es${path}`);

/** The path without the language prefix (for the app chrome, which compares routes). */
export const stripLocale = (path: string) => (path === "/es" ? "/" : path.startsWith("/es/") ? path.slice(3) : path);

/** Where a trip leaves from before the traveler says: São Paulo in Portuguese, Buenos Aires in Spanish. */
export const DEFAULT_ORIGIN_OF: Record<Lang, string> = { pt: "3550308", es: "ext-buenos-aires" };

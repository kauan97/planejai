/**
 * Our affiliate programs. Same buttons with or without a partner (decision of 04/12/2026, product + UX):
 * a program listed here only swaps the plain link for our tracked one (no badge per button since
 * 04/12/2026; the disclosure is the "Reserve pelos links do Roteiro SC" line in "Antes de ir")
 * (withPartners in booking.ts). A program not listed keeps its plain link.
 *
 * These ids are public by nature (they travel in the link), so they live in the code. Never read by the
 * engine: the recommendation (neighborhood, arrival mode, places) cannot depend on a commission
 * (guarded by booking.test.ts).
 */
export type ProgramId =
  | "booking"
  | "hoteis"
  | "airbnb"
  | "hostelworld"
  | "google-voos"
  | "skyscanner"
  | "clickbus"
  | "buser"
  | "deonibus"
  | "civitatis"
  | "rentcars"
  | "qeeq"
  | "airalo"
  | "saily"
  | "melhor-seguro";

export type Affiliate = {
  /** How the plain URL becomes our tracked link; null = no tracked link for that page (keep it plain). */
  wrap: (url: string) => string | null;
};

/** Travelpayouts account (marker shown in the dashboard as "ID"). */
export const TRAVELPAYOUTS_MARKER = "816518";

/**
 * Travelpayouts programs that give one short link per page (generated in the dashboard; the click adds
 * our marker) instead of a deep-link format: each page we link to is mapped to its short link. A page
 * not mapped stays a plain link (wrap → null). Resolved on 04/12/2026: each lands on the intended page.
 * - QEEQ (5–10%, 30-day cookie): airport pages, in Portuguese and reais.
 * - Airalo (12%, 30 days) and Saily (15%, 30 days): the Brazil eSIM page, for travelers from abroad.
 */
export const PAGE_LINKS: Record<string, string> = {
  "https://www.qeeq.com/locations/airports/car-rental-florianopolis-airport-id-98662": "https://qeeq.tpm.li/n351ROdx",
  "https://www.qeeq.com/locations/airports/car-rental-navegantes-airport-id-98422": "https://qeeq.tpm.li/k4ZUOqNc",
  "https://www.airalo.com/brazil-esim": "https://airalo.tpm.li/A7D7wG77",
  "https://saily.com/esim-brazil/": "https://saily.tpm.li/KBgn6HXD",
};
const byPage = (url: string) => PAGE_LINKS[url] ?? null;

/** Awin account (publisher id, "PF - Roteiro SC"). */
export const AWIN_PUBLISHER = "3177575";
/**
 * Awin deep link: any page of the advertiser, wrapped. Checked on 12/12/2026 by following the redirect: it
 * keeps the path and the query (route, dates, ages) and adds `awc=<mid>_...`, the click id that pays us.
 * Advertiser ids (awinmid): DeÔnibus BR 65292, Melhor Seguro BR 120992 (from the tech lead's Link Builder).
 */
const awin = (mid: number) => (url: string) =>
  `https://www.awin1.com/cread.php?awinmid=${mid}&awinaffid=${AWIN_PUBLISHER}&ued=${encodeURIComponent(url)}`;

/**
 * Approved programs. Example, once Travelpayouts approves Booking:
 *   booking: { wrap: (url) => `https://tp.media/r?marker=${TRAVELPAYOUTS_MARKER}&trs=<TRS>&p=<P>&u=${encodeURIComponent(url)}` },
 * (exact format from the program's dashboard; test the deep link on a phone before turning it on).
 */
export const AFFILIATES: Partial<Record<ProgramId, Affiliate>> = {
  qeeq: { wrap: byPage },
  airalo: { wrap: byPage },
  saily: { wrap: byPage },
  // Awin, approved 11/12/2026. Quero Passagem was approved too but stays OFF on purpose (0,01% conversion and
  // eCPC zero in the Awin panel, 11/12/2026): do not add it without a new decision (docs/plano-monetizacao.md).
  deonibus: { wrap: awin(65292) },
  "melhor-seguro": { wrap: awin(120992) },
};

export const isMonetized = (id: string): boolean => id in AFFILIATES;

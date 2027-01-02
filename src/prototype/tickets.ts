/**
 * Tickets with our affiliate link or coupon (docs/desenho-ingressos-afiliados.md). One rule for the itinerary, the
 * guides, /ig, /i, the story art and the reel gate: a seller shows only while its price was compared with the official
 * box office in the last 30 days, a coupon only while tested in the last 30 and not expired. Past that both leave every
 * screen by themselves. Never read by the engine (booking.test.ts), and never a price or a percentage here.
 */
import { AFFILIATES } from "./affiliates";

export const TICKET_MAX_AGE_DAYS = 30;
export const TICKET_SOURCES = ["roteiro", "guia", "home", "ig", "story", "reel", "pdf"] as const;
export type TicketSource = (typeof TICKET_SOURCES)[number];

export type SellerId = "parksnet" | "civitatis";
export type TicketSeller = { seller: SellerId; url: string; checkedAt: string | null; coupon?: { code: string; testedAt: string; validUntil: string | null } | undefined };
/** `until`: last day the offer may show without a new check (static pages hide it after that). */
export type TicketOffer = { seller: SellerId; label: string; url: string; coupon: string | null; couponUntil: string | null; until: string };

export const SELLER_LABEL: Record<SellerId, string> = { parksnet: "Parksnet", civitatis: "Civitatis" };

const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** Today in Santa Catarina. */
export const ticketDay = (now = new Date()): string => new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

/** The first seller still valid today (the file's order is cheapest first), with our tracked link. */
export function ticketOffer(sellers: readonly TicketSeller[], today = ticketDay()): TicketOffer | null {
  for (const s of sellers) {
    if (!s.checkedAt) continue;
    const until = addDays(s.checkedAt, TICKET_MAX_AGE_DAYS);
    if (until < today) continue;
    const c = s.coupon;
    const fresh = c ? addDays(c.testedAt, TICKET_MAX_AGE_DAYS) : null;
    const couponUntil = c && fresh ? (c.validUntil && c.validUntil < fresh ? c.validUntil : fresh) : null;
    const valid = couponUntil !== null && couponUntil >= today;
    const coupon = valid ? c!.code : null;
    const url = AFFILIATES[s.seller]?.wrap(s.url, coupon) ?? null;
    if (!url) continue;
    return { seller: s.seller, label: SELLER_LABEL[s.seller], url, coupon, couponUntil: valid ? couponUntil : null, until };
  }
  return null;
}

/** From a place of the runtime (tag written by runtime.ts from tours.json). */
export function placeTicket(tags: Record<string, string | undefined>, today = ticketDay()): TicketOffer | null {
  const raw = tags["roteirosc:tickets"];
  if (!raw) return null;
  try {
    return ticketOffer(JSON.parse(raw) as TicketSeller[], today);
  } catch {
    return null;
  }
}

/**
 * Cities whose guides and place pages already show the ticket button. Indexed pages change one city at a time: the next
 * one (Pomerode, in `blumenau`) enters only if Search Console shows no drop (docs/desenho-ingressos-afiliados.md). The
 * itinerary, the home and /ig do not wait.
 */
const GUIDE_CITIES: ReadonlySet<string> = new Set(["balneario-camboriu"]);
export const guideTicket = (destino: string, tags: Record<string, string | undefined>, today = ticketDay()): TicketOffer | null => (GUIDE_CITIES.has(destino) ? placeTicket(tags, today) : null);

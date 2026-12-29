/**
 * Every ticketed sight, straight from tours.json (server and scripts only: /ig, /i, story art, reel gate), so those do
 * not load a whole city's runtime. The itinerary and the guides read the same data from the place's tag (tickets.ts).
 */
import bc from "../../data/balneario-camboriu/tours.json";
import { ticketDay, ticketOffer, type TicketOffer, type TicketSeller } from "./tickets";

type Entry = { id: string; ticket?: { name: string; city?: string; mentions: string[]; sellers: TicketSeller[] } };
const FILES: Record<string, { programs: Entry[]; links: Entry[] }> = { "balneario-camboriu": bc as { programs: Entry[]; links: Entry[] } };

/** `city`: only when the sight is outside the destination's own city (Beto Carrero, in Penha). */
export type TicketSight = { id: string; destino: string; name: string; city?: string | undefined; mentions: string[]; sellers: TicketSeller[] };
export type TicketListed = TicketSight & { offer: TicketOffer };

export const TICKET_SIGHTS: readonly TicketSight[] = Object.entries(FILES).flatMap(([destino, f]) =>
  [...f.links, ...f.programs].flatMap((e) => (e.ticket ? [{ id: e.id, destino, ...e.ticket }] : [])),
);

/** Only what is valid today, in the file's order (never by commission). */
export function validTickets(today = ticketDay(), sights: readonly TicketSight[] = TICKET_SIGHTS): TicketListed[] {
  return sights.flatMap((s) => {
    const offer = ticketOffer(s.sellers, today);
    return offer ? [{ ...s, offer }] : [];
  });
}

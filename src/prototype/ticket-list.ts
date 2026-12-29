/**
 * Every ticketed sight, straight from tours.json (server and scripts only: /ig, /i, story art, reel gate), so those do
 * not load a whole city's runtime. The itinerary and the guides read the same data from the place's tag (tickets.ts).
 */
import bc from "../../data/balneario-camboriu/tours.json";
import blumenau from "../../data/blumenau/tours.json";
import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { ticketDay, ticketOffer, type TicketOffer, type TicketSeller } from "./tickets";

type Entry = { id: string; ticket?: { name: string; city?: string; mentions: string[]; sellers: TicketSeller[] } };
/** `listed`: sights that are not in our base (no place, no page), only sold from the ticket lists. */
type File = { programs: Entry[]; links: Entry[]; listed?: Entry[] };
const FILES: Partial<Record<DestinationId, File>> = { "balneario-camboriu": bc as File, blumenau: blumenau as File };

/** `city`: only when the sight is outside the destination's own city (Beto Carrero, in Penha). */
export type TicketSight = { id: string; destino: DestinationId; name: string; city?: string | undefined; mentions: string[]; sellers: TicketSeller[] };
export type TicketListed = TicketSight & { offer: TicketOffer };

export const TICKET_SIGHTS: readonly TicketSight[] = (Object.entries(FILES) as [DestinationId, File][]).flatMap(([destino, f]) =>
  [...f.links, ...f.programs, ...(f.listed ?? [])].flatMap((e) => (e.ticket ? [{ id: e.id, destino, ...e.ticket }] : [])),
);

/** Only what is valid today, in the file's order (never by commission). */
export function validTickets(today = ticketDay(), sights: readonly TicketSight[] = TICKET_SIGHTS): TicketListed[] {
  return sights.flatMap((s) => {
    const offer = ticketOffer(s.sellers, today);
    return offer ? [{ ...s, offer }] : [];
  });
}

/** By city, for the home tabs and /ig: Balneário Camboriú first (tech lead, 29/12/2026), then the ones with more sights. */
export function ticketsByCity<T extends { destino: DestinationId; city?: string | undefined }>(tickets: readonly T[]): { city: string; tickets: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const t of tickets) {
    const city = t.city ?? DESTINATIONS[t.destino].name;
    groups.set(city, [...(groups.get(city) ?? []), t]);
  }
  const first = DESTINATIONS["balneario-camboriu"].name;
  return [...groups].map(([city, list]) => ({ city, tickets: list })).sort((a, b) => Number(b.city === first) - Number(a.city === first) || b.tickets.length - a.tickets.length);
}

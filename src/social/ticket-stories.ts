/**
 * Ticket stories ready to post by hand (the Instagram API cannot add the link sticker). An art shows only while the
 * sight has a valid offer AND the coupon printed on it is the one that works today: art is an image, it cannot update.
 * A general art (`sights`) needs that from every sight it shows, and links to the ticket list of /ig.
 */
import { validTickets, type TicketListed } from "@/prototype/ticket-list";
import { ticketDay } from "@/prototype/tickets";
import stories from "./ticket-stories.json";

export type TicketStory = { id: string; title: string; tip: string; art: string; link: string; seller: string };

export function ticketStories(today = ticketDay(), listed: readonly TicketListed[] = validTickets(today)): TicketStory[] {
  return stories.flatMap((s) => {
    const ids = s.sights?.map((t) => t.id) ?? [s.id];
    const sights = ids.flatMap((id) => listed.find((t) => t.id === id && t.offer.coupon === s.coupon) ?? []);
    if (!s.art || !sights[0] || sights.length < ids.length) return [];
    const link = s.sights ? `https://roteirosc.com.br/ig?via=story-${s.id}#ingressos` : `https://roteirosc.com.br/i/${s.id}?de=story`;
    return [{ id: s.id, title: s.title, tip: s.tip, art: `/stories/${s.art}`, link, seller: sights[0].offer.label }];
  });
}

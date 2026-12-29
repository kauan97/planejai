/**
 * Ticket stories ready to post by hand (the Instagram API cannot add the link sticker). An art shows only while the
 * sight has a valid offer AND the coupon printed on it is the one that works today: art is an image, it cannot update.
 */
import { validTickets, type TicketListed } from "@/prototype/ticket-list";
import { ticketDay } from "@/prototype/tickets";
import stories from "./ticket-stories.json";

export type TicketStory = { id: string; title: string; tip: string; art: string; link: string; seller: string; priceCheckedAt: string | null };

export function ticketStories(today = ticketDay(), listed: readonly TicketListed[] = validTickets(today)): TicketStory[] {
  return stories.flatMap((s) => {
    const sight = listed.find((t) => t.id === s.id);
    if (!sight || !s.art || sight.offer.coupon !== s.coupon) return [];
    return [{ id: s.id, title: s.title, tip: s.tip, art: `/stories/${s.art}`, link: `https://roteirosc.com.br/i/${s.id}?de=story`, seller: sight.offer.label, priceCheckedAt: s.price?.checkedAt ?? null }];
  });
}

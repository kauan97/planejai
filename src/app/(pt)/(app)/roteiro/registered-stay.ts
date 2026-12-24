/**
 * A registered lodging's card (docs/desenho-hospedagem-cadastrada.md, 24/12/2026): the ready WhatsApp message and the
 * "Por que esta?" line, both made only from what the trip and the owner told us. No price, no availability.
 */
import type { UiText } from "@/i18n/ui/pt";
import type { Itinerary } from "@/prototype/engine";

type StayText = UiText["itinerary"]["stay"];
type Card = Itinerary["registered"][number];

/** "2026-01-10" → "10/01". */
const dayMonth = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export type StayTrip = {
  city: string;
  adultos: number;
  criancas: number[];
  /** First and last day, only when the traveler gave the dates (inicio); otherwise the month name. */
  dates: { from: string; to: string } | null;
  month: string;
};

export function stayMessage(S: StayText, trip: StayTrip): string {
  const M = S.message;
  const when = trip.dates ? M.dates(trip.city, dayMonth(trip.dates.from), dayMonth(trip.dates.to)) : M.month(trip.city, trip.month);
  const who = [M.adults(trip.adultos), ...(trip.criancas.length ? [M.kids(trip.criancas)] : [])].join(M.and);
  return [M.hello, when, M.party(who), M.ask].join(" ");
}

export function stayWhatsappLink(number: string, text: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** "cabe o grupo (até 2 pessoas), a 4 km do Centro, vaga de carro": the facts that made it fit this trip. */
export function stayReasons(S: StayText, card: Card, trip: { pet: boolean; mobilidade: boolean; kids: boolean }): string {
  const R = S.reasons;
  const offers = new Set(card.stay.offers);
  const parts = [
    ...(card.place.tags.capacity ? [R.fits(card.place.tags.capacity)] : []),
    card.km === null ? R.inArea : R.near(card.km),
    ...(trip.pet && offers.has("pet") ? [R.pet] : []),
    ...(trip.mobilidade && offers.has("acessivel") ? [R.accessible] : []),
    ...(trip.kids && offers.has("criancas") ? [R.kids] : []),
    ...(offers.has("estacionamento") ? [R.parking] : []),
    ...(offers.has("cafe") ? [R.breakfast] : []),
  ];
  const line = parts.join(", ");
  return `${line.charAt(0).toUpperCase()}${line.slice(1)}.`;
}

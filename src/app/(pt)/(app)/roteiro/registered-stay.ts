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
  /** Counted apart from the adults in the app ("idosos"). */
  idosos: number;
  criancas: number[];
  /** First and last day, only when the traveler gave the dates (inicio); otherwise the month name. */
  dates: { from: string; to: string } | null;
  month: string;
  /** Days of the itinerary: the nights are one less (the last day is the trip back). */
  days: number;
  /**
   * Where the group leaves from ("Curitiba, PR") and, only when the traveler chose it (chegada), how: the engine's own
   * pick is a suggestion, not their plan. Null when they already are in the region.
   */
  travel: { mode: "car" | "bus" | "flight" | null; from: string } | null;
  pet: boolean;
  accessible: boolean;
};

/**
 * The ready WhatsApp message (tech lead, 24/12/2026: "bem rica"): one line per fact the owner needs to answer with a
 * price, so nobody has to ask "quantas pessoas? quantas noites?". Only what the traveler told us; never the gestante
 * flag (sensitive) nor a budget.
 */
export function stayMessage(S: StayText, trip: StayTrip): string {
  const M = S.message;
  const nights = M.nights(Math.max(1, trip.days - 1));
  const when = trip.dates ? M.dates(dayMonth(trip.dates.from), dayMonth(trip.dates.to), nights) : M.month(trip.month, nights);
  const parts = [...(trip.adultos ? [M.adults(trip.adultos)] : []), ...(trip.idosos ? [M.seniors(trip.idosos)] : []), ...(trip.criancas.length ? [M.kids(trip.criancas)] : [])];
  const who = parts.length > 1 ? `${parts.slice(0, -1).join(M.list)}${M.and}${parts.at(-1)}` : parts[0]!;
  const lines = [
    when,
    M.party(who),
    ...(trip.travel ? [trip.travel.mode ? `${M.travel[trip.travel.mode]}${M.from(trip.travel.from)}` : M.origin(trip.travel.from)] : []),
    ...(trip.pet ? [M.pet] : []),
    ...(trip.accessible ? [M.accessible] : []),
  ];
  return [M.hello(trip.city), lines.join("\n"), M.ask].join("\n\n");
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
